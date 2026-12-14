// Lote dinheiro genérico: loja (catálogo/carrinho/pedidos), pagamento
// Pix (Mercado Pago), entrega automática e renovação de aluguel.
// Serve Club, gamer+futebol, aluguel e demo — nada específico de um
// projeto. Estado em database/dinheiro.json (fora do Git, como os
// outros database/*.json). Entrega de produto digital fica só nesse
// arquivo, nunca aparece no catálogo.
//
// Idempotência: o claim de liberação é gravado em disco ANTES de
// entregar/renovar. Webhook repetido, polling + webhook juntos ou
// restart no meio nunca liberam o mesmo pagamento duas vezes.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { DATABASE_DIR, OWNER_LID } from "../config.js";
import { errorLog, infoLog, warningLog } from "../utils/logger.js";
import {
  cancelarPagamentoPix,
  consultarPagamentoPix,
  criarCobrancaPix,
  isMercadoPagoConfigured,
  mercadoPagoWebhookSecret,
  validarAssinaturaWebhookMP,
} from "./mercadoPagoPix.js";

export const WEBHOOK_PATH = "/webhook/mercadopago";
const EXPIRA_MINUTOS_PADRAO = 30;

function dbPath(custom) {
  return custom || process.env.DINHEIRO_DATABASE_PATH || path.join(DATABASE_DIR, "dinheiro.json");
}
function alugueisPath(custom) {
  return custom || process.env.ALUGUEIS_DATABASE_PATH || path.join(DATABASE_DIR, "alugueis.json");
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8")) || fallback;
  } catch {
    return fallback;
  }
}
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmp, file);
}

export function lerDinheiro(custom) {
  const db = readJson(dbPath(custom), {});
  db.produtos = Array.isArray(db.produtos) ? db.produtos : [];
  db.carrinhos = db.carrinhos || {};
  db.pedidos = Array.isArray(db.pedidos) ? db.pedidos : [];
  db.pagamentos = db.pagamentos || {}; // paymentId -> claim/liberação
  db.config = db.config || {}; // { aluguelPrecoDia }
  return db;
}
function salvarDinheiro(db, custom) {
  writeJson(dbPath(custom), db);
}

export function formatarReais(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/** "49,90" / "R$ 49.90" / "49" -> 49.9 ; inválido -> null */
export function parsePreco(texto) {
  if (typeof texto === "number") return texto > 0 ? Math.round(texto * 100) / 100 : null;
  const limpo = String(texto || "")
    .replace(/r\$/i, "")
    .trim()
    .replace(/\.(?=\d{3}(\D|$))/g, "")
    .replace(",", ".");
  const num = Number(limpo);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : null;
}

// ---------- Produtos ----------
export function listarProdutos({ apenasAtivos = true } = {}, custom) {
  const db = lerDinheiro(custom);
  return db.produtos.filter((p) => !apenasAtivos || p.ativo !== false);
}

export function adicionarProduto(dados, custom) {
  const preco = parsePreco(dados.preco);
  if (!dados.nome?.trim()) return { ok: false, motivo: "nome" };
  if (!preco) return { ok: false, motivo: "preco" };
  const entregaTipo = dados.entregaTipo === "manual" ? "manual" : "digital";
  if (entregaTipo === "digital" && !String(dados.entregaTexto || "").trim()) {
    return { ok: false, motivo: "entrega" };
  }
  const db = lerDinheiro(custom);
  const produto = {
    id: `prod-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
    nome: dados.nome.trim().slice(0, 120),
    preco,
    descricao: String(dados.descricao || "").trim().slice(0, 500),
    fotoUrl: /^https?:\/\//i.test(dados.fotoUrl || "") ? dados.fotoUrl.trim() : "",
    entregaTipo,
    entregaTexto: entregaTipo === "digital" ? String(dados.entregaTexto).trim().slice(0, 2000) : "",
    estoque:
      dados.estoque == null || dados.estoque === "" ? null : Math.max(0, parseInt(dados.estoque, 10) || 0),
    ativo: true,
    criadoEm: Date.now(),
  };
  db.produtos.push(produto);
  salvarDinheiro(db, custom);
  return { ok: true, produto, numero: db.produtos.filter((p) => p.ativo !== false).length };
}

export function produtoPorNumero(numero, custom) {
  const ativos = listarProdutos({}, custom);
  const idx = Number(numero) - 1;
  return Number.isInteger(idx) && idx >= 0 && idx < ativos.length ? ativos[idx] : null;
}

export function removerProduto(numero, custom) {
  const alvo = produtoPorNumero(numero, custom);
  if (!alvo) return { ok: false };
  const db = lerDinheiro(custom);
  const prod = db.produtos.find((p) => p.id === alvo.id);
  if (prod) prod.ativo = false; // desativa, não apaga: pedidos antigos mantêm referência
  salvarDinheiro(db, custom);
  return { ok: true, produto: alvo };
}

// ---------- Carrinho ----------
export function verCarrinho(userId, custom) {
  const db = lerDinheiro(custom);
  const itens = db.carrinhos[userId]?.itens || [];
  const detalhados = itens
    .map((item) => {
      const produto = db.produtos.find((p) => p.id === item.produtoId && p.ativo !== false);
      return produto ? { produto, qtd: item.qtd, subtotal: produto.preco * item.qtd } : null;
    })
    .filter(Boolean);
  return {
    itens: detalhados,
    total: Math.round(detalhados.reduce((s, i) => s + i.subtotal, 0) * 100) / 100,
  };
}

export function adicionarAoCarrinho(userId, numero, qtd = 1, custom) {
  const produto = produtoPorNumero(numero, custom);
  if (!produto) return { ok: false, motivo: "produto" };
  const quantidade = Math.min(99, Math.max(1, parseInt(qtd, 10) || 1));
  if (produto.estoque != null && produto.estoque < quantidade) {
    return { ok: false, motivo: "estoque", produto };
  }
  const db = lerDinheiro(custom);
  db.carrinhos[userId] = db.carrinhos[userId] || { itens: [] };
  const existente = db.carrinhos[userId].itens.find((i) => i.produtoId === produto.id);
  if (existente) existente.qtd = Math.min(99, existente.qtd + quantidade);
  else db.carrinhos[userId].itens.push({ produtoId: produto.id, qtd: quantidade });
  db.carrinhos[userId].atualizadoEm = Date.now();
  salvarDinheiro(db, custom);
  return { ok: true, produto, carrinho: verCarrinho(userId, custom) };
}

export function removerDoCarrinho(userId, numero, custom) {
  const produto = produtoPorNumero(numero, custom);
  if (!produto) return { ok: false, motivo: "produto" };
  const db = lerDinheiro(custom);
  const carrinho = db.carrinhos[userId];
  if (carrinho) {
    carrinho.itens = carrinho.itens.filter((i) => i.produtoId !== produto.id);
    salvarDinheiro(db, custom);
  }
  return { ok: true, produto, carrinho: verCarrinho(userId, custom) };
}

export function limparCarrinho(userId, custom) {
  const db = lerDinheiro(custom);
  delete db.carrinhos[userId];
  salvarDinheiro(db, custom);
}

// ---------- Pedidos / checkout ----------
function novoPedidoId(db) {
  let id;
  do {
    id = `pedido-${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
  } while (db.pedidos.some((p) => p.id === id));
  return id;
}

function registrarPedido(db, pedido) {
  db.pedidos.push(pedido);
  if (pedido.paymentId) {
    db.pagamentos[String(pedido.paymentId)] = {
      pedidoId: pedido.id,
      status: pedido.status,
      claimLiberacaoEm: null,
      liberadoEm: null,
    };
  }
  return pedido;
}

async function criarPedidoComPix({ db, custom, pedidoBase, descricao, fetchImpl, env }) {
  const pedido = { ...pedidoBase, id: novoPedidoId(db), criadoEm: Date.now() };
  const cobranca = await criarCobrancaPix({
    valor: pedido.total,
    descricao,
    externalReference: pedido.id,
    expiraMinutos: EXPIRA_MINUTOS_PADRAO,
    fetchImpl,
    env,
  });
  pedido.paymentId = cobranca.id;
  pedido.status = "aguardando_pagamento";
  pedido.qrCode = cobranca.qrCode;
  pedido.ticketUrl = cobranca.ticketUrl;
  pedido.expiraEm = cobranca.expiraEm;
  registrarPedido(db, pedido);
  salvarDinheiro(db, custom);
  return { pedido, cobranca };
}

/**
 * Checkout do carrinho. Sem token MP: { ok:false, motivo:"pix_nao_ativado" }
 * e NENHUM pedido é criado (não inventa pagamento). Com token: cria a
 * cobrança, grava o pedido aguardando e limpa o carrinho.
 */
export async function checkoutCarrinho({ userId, userJid, nome }, { custom, fetchImpl, env } = {}) {
  const carrinho = verCarrinho(userId, custom);
  if (!carrinho.itens.length) return { ok: false, motivo: "carrinho_vazio" };
  for (const { produto, qtd } of carrinho.itens) {
    if (produto.estoque != null && produto.estoque < qtd) {
      return { ok: false, motivo: "estoque", produto };
    }
  }
  if (!isMercadoPagoConfigured(env)) return { ok: false, motivo: "pix_nao_ativado" };

  const db = lerDinheiro(custom);
  const itens = carrinho.itens.map(({ produto, qtd }) => ({
    produtoId: produto.id,
    nome: produto.nome,
    preco: produto.preco,
    qtd,
    entregaTipo: produto.entregaTipo,
  }));
  const { pedido, cobranca } = await criarPedidoComPix({
    db,
    custom,
    pedidoBase: {
      tipo: "loja",
      userId,
      userJid: userJid || userId,
      nome: nome || "",
      itens,
      total: carrinho.total,
    },
    descricao: `Loja: ${itens.map((i) => `${i.qtd}x ${i.nome}`).join(", ")}`,
    fetchImpl,
    env,
  });
  limparCarrinho(userId, custom);
  return { ok: true, pedido, cobranca };
}

// ---------- Aluguel ----------
export function lerAlugueis(customAlugueis) {
  return readJson(alugueisPath(customAlugueis), {});
}
export function salvarAlugueis(dados, customAlugueis) {
  writeJson(alugueisPath(customAlugueis), dados);
}
export function precoDiaAluguel(custom) {
  const preco = lerDinheiro(custom).config.aluguelPrecoDia;
  return preco > 0 ? preco : null;
}
export function definirPrecoDiaAluguel(valor, custom) {
  const preco = parsePreco(valor);
  if (!preco) return { ok: false };
  const db = lerDinheiro(custom);
  db.config.aluguelPrecoDia = preco;
  salvarDinheiro(db, custom);
  return { ok: true, preco };
}

/**
 * Renovação de aluguel via Pix. Só grupo COM registro de aluguel
 * (ativo ou vencido) — grupo sem registro segue livre e nada é
 * cobrado (Club não é afetado). Preço/dia é definido pelo dono
 * (!aluguel preco); sem preço, não inventa valor.
 */
export async function checkoutRenovacaoAluguel(
  { grupoJid, userId, userJid, nome, dias },
  { custom, customAlugueis, fetchImpl, env } = {},
) {
  const alugueis = lerAlugueis(customAlugueis);
  if (!alugueis[grupoJid]) return { ok: false, motivo: "sem_aluguel" };
  const precoDia = precoDiaAluguel(custom);
  if (!precoDia) return { ok: false, motivo: "sem_preco" };
  const diasNum = Math.min(365, Math.max(1, parseInt(dias, 10) || 30));
  if (!isMercadoPagoConfigured(env)) return { ok: false, motivo: "pix_nao_ativado", dias: diasNum, total: precoDia * diasNum };

  const db = lerDinheiro(custom);
  const total = Math.round(precoDia * diasNum * 100) / 100;
  const { pedido, cobranca } = await criarPedidoComPix({
    db,
    custom,
    pedidoBase: {
      tipo: "aluguel",
      grupoJid,
      dias: diasNum,
      userId,
      userJid: userJid || userId,
      nome: nome || "",
      itens: [{ nome: `Aluguel do bot (${diasNum} dias)`, preco: total, qtd: 1 }],
      total,
    },
    descricao: `Renovação aluguel do bot — ${diasNum} dias`,
    fetchImpl,
    env,
  });
  return { ok: true, pedido, cobranca };
}

// ---------- Confirmação / liberação (claim antes de entregar) ----------
function textoEntrega(pedido, db) {
  const linhas = [`✅ *Pagamento confirmado!* Pedido *${pedido.id}*`, ""];
  const manuais = [];
  for (const item of pedido.itens || []) {
    const produto = db.produtos.find((p) => p.id === item.produtoId);
    if (produto?.entregaTipo === "digital" && produto.entregaTexto) {
      linhas.push(`📦 *${item.nome}*`, produto.entregaTexto, "");
    } else if (item.entregaTipo === "manual" || produto?.entregaTipo === "manual") {
      manuais.push(item.nome);
    }
  }
  if (manuais.length) {
    linhas.push(
      `🛎️ *${manuais.join(", ")}*: entrega manual — o dono já foi avisado e te chama aqui no PV.`,
    );
  }
  return { texto: linhas.join("\n").trim(), temManual: manuais.length > 0 };
}

/**
 * Libera um pagamento aprovado UMA vez só. O claim é gravado em disco
 * antes de qualquer envio/renovação; chamada repetida (webhook x2,
 * polling + webhook) retorna { liberado:false, duplicado:true }.
 * socket pode ser null (testes): a liberação/claim acontece igual e
 * as mensagens são devolvidas em `mensagens` pra quem chamou enviar.
 */
export async function liberarPagamentoAprovado(
  { paymentId, externalReference },
  { custom, customAlugueis, socket, agora = Date.now() } = {},
) {
  const db = lerDinheiro(custom);
  const registro = db.pagamentos[String(paymentId)];
  const pedido =
    db.pedidos.find((p) => p.id === registro?.pedidoId) ||
    db.pedidos.find((p) => p.id === externalReference) ||
    db.pedidos.find((p) => String(p.paymentId) === String(paymentId));
  if (!pedido) return { liberado: false, motivo: "pedido_nao_encontrado" };

  const reg = db.pagamentos[String(paymentId)] || {
    pedidoId: pedido.id,
    claimLiberacaoEm: null,
    liberadoEm: null,
  };
  db.pagamentos[String(paymentId)] = reg;
  if (reg.claimLiberacaoEm || pedido.status === "entregue" || pedido.status === "manual_pendente") {
    return { liberado: false, duplicado: true, pedido };
  }
  // CLAIM em disco antes de entregar/renovar.
  reg.claimLiberacaoEm = agora;
  reg.status = "approved";
  pedido.pagoEm = agora;
  salvarDinheiro(db, custom);

  const mensagens = []; // { para, texto }
  if (pedido.tipo === "aluguel") {
    const alugueis = lerAlugueis(customAlugueis);
    const atual = alugueis[pedido.grupoJid] || {};
    const base = Math.max(agora, atual.expiraEm || 0);
    alugueis[pedido.grupoJid] = {
      ...atual,
      expiraEm: base + pedido.dias * 86400000,
      ativadoEm: atual.ativadoEm || agora,
      renovadoEm: agora,
      ultimoPedidoId: pedido.id,
    };
    salvarAlugueis(alugueis, customAlugueis);
    pedido.status = "entregue";
    pedido.novoVencimento = alugueis[pedido.grupoJid].expiraEm;
    mensagens.push({
      para: pedido.grupoJid,
      texto:
        `✅ *Aluguel renovado!* +${pedido.dias} dia(s) de bot neste grupo.\n` +
        `📅 Novo vencimento: ${new Date(pedido.novoVencimento).toLocaleDateString("pt-BR")}`,
    });
    if (pedido.userJid && pedido.userJid !== pedido.grupoJid) {
      mensagens.push({
        para: pedido.userJid,
        texto: `✅ Pagamento confirmado e aluguel renovado por +${pedido.dias} dia(s). Obrigado!`,
      });
    }
  } else {
    const { texto, temManual } = textoEntrega(pedido, db);
    pedido.status = temManual ? "manual_pendente" : "entregue";
    mensagens.push({ para: pedido.userJid || pedido.userId, texto });
    if (temManual) {
      mensagens.push({
        para: process.env.OWNER_JID || OWNER_LID,
        texto:
          `🛎️ *Pedido pago aguardando entrega manual*\n` +
          `Pedido: *${pedido.id}* • ${formatarReais(pedido.total)}\n` +
          `Cliente: ${pedido.nome || pedido.userId} (${pedido.userJid || pedido.userId})\n` +
          `Itens: ${(pedido.itens || []).map((i) => `${i.qtd}x ${i.nome}`).join(", ")}\n` +
          `Depois de entregar: *!pedidos entregar ${pedido.id}*`,
      });
    }
    // Estoque só baixa na liberação (claim já gravado = 1x só).
    for (const item of pedido.itens || []) {
      const produto = db.produtos.find((p) => p.id === item.produtoId);
      if (produto && produto.estoque != null) {
        produto.estoque = Math.max(0, produto.estoque - item.qtd);
      }
    }
  }
  reg.liberadoEm = Date.now();
  salvarDinheiro(db, custom);

  if (socket) {
    for (const msg of mensagens) {
      try {
        await socket.sendMessage(msg.para, { text: msg.texto });
      } catch (err) {
        warningLog(`[Dinheiro] Falha ao avisar ${msg.para}: ${err.message}`);
      }
    }
  }
  infoLog(`[Dinheiro] Pagamento ${paymentId} liberado (pedido ${pedido.id}, tipo ${pedido.tipo}).`);
  return { liberado: true, pedido, mensagens };
}

/** Marca pedido manual como entregue (dono, depois de entregar). */
export function marcarPedidoEntregue(pedidoId, custom) {
  const db = lerDinheiro(custom);
  const pedido = db.pedidos.find((p) => p.id === pedidoId);
  if (!pedido) return { ok: false, motivo: "nao_encontrado" };
  pedido.status = "entregue";
  pedido.entregueEm = Date.now();
  salvarDinheiro(db, custom);
  return { ok: true, pedido };
}

export function listarPedidos({ limite = 20 } = {}, custom) {
  return [...lerDinheiro(custom).pedidos].reverse().slice(0, limite);
}
export function pedidoPorId(pedidoId, custom) {
  return lerDinheiro(custom).pedidos.find((p) => p.id === pedidoId) || null;
}
export function pedidosDoUsuario(userId, custom) {
  return lerDinheiro(custom).pedidos.filter((p) => p.userId === userId);
}

/**
 * Confere um pedido no Mercado Pago (polling sob demanda do
 * !pagamento). Aprovado -> libera (claim). Vencido/cancelado ->
 * marca expirado/cancelado. Sem token, devolve o status local.
 */
export async function conferirPedido(pedidoId, { custom, customAlugueis, socket, fetchImpl, env, agora = Date.now() } = {}) {
  const pedido = pedidoPorId(pedidoId, custom);
  if (!pedido) return { ok: false, motivo: "nao_encontrado" };
  if (["entregue", "manual_pendente"].includes(pedido.status)) {
    return { ok: true, pedido, jaLiberado: true };
  }
  if (!isMercadoPagoConfigured(env) || !pedido.paymentId) {
    return { ok: true, pedido, semToken: !isMercadoPagoConfigured(env) };
  }
  const pagamento = await consultarPagamentoPix(pedido.paymentId, { fetchImpl, env });
  return aplicarStatusPagamento(pedido, pagamento, { custom, customAlugueis, socket, agora });
}

export async function aplicarStatusPagamento(pedido, pagamento, { custom, customAlugueis, socket, agora = Date.now() } = {}) {
  if (pagamento.status === "approved") {
    const resultado = await liberarPagamentoAprovado(
      { paymentId: pagamento.id, externalReference: pagamento.externalReference || pedido.id },
      { custom, customAlugueis, socket, agora },
    );
    return { ok: true, pedido: resultado.pedido || pedido, liberado: resultado.liberado, duplicado: !!resultado.duplicado };
  }
  const db = lerDinheiro(custom);
  const atual = db.pedidos.find((p) => p.id === pedido.id);
  if (atual && atual.status === "aguardando_pagamento") {
    if (["cancelled", "rejected"].includes(pagamento.status)) atual.status = "cancelado";
    else if (atual.expiraEm && atual.expiraEm < agora) atual.status = "expirado";
    salvarDinheiro(db, custom);
    return { ok: true, pedido: atual };
  }
  return { ok: true, pedido: atual || pedido };
}

export async function cancelarPedido(pedidoId, { custom, fetchImpl, env } = {}) {
  const pedido = pedidoPorId(pedidoId, custom);
  if (!pedido) return { ok: false, motivo: "nao_encontrado" };
  if (pedido.status !== "aguardando_pagamento") return { ok: false, motivo: "status", pedido };
  if (isMercadoPagoConfigured(env) && pedido.paymentId) {
    await cancelarPagamentoPix(pedido.paymentId, { fetchImpl, env });
  }
  const db = lerDinheiro(custom);
  const atual = db.pedidos.find((p) => p.id === pedidoId);
  atual.status = "cancelado";
  salvarDinheiro(db, custom);
  return { ok: true, pedido: atual };
}

/** Expira pedidos aguardando além do prazo (sem chamar o MP). */
export function expirarPedidosVencidos({ custom, agora = Date.now() } = {}) {
  const db = lerDinheiro(custom);
  let expirados = 0;
  for (const pedido of db.pedidos) {
    if (pedido.status === "aguardando_pagamento" && pedido.expiraEm && pedido.expiraEm < agora) {
      pedido.status = "expirado";
      expirados += 1;
    }
  }
  if (expirados) salvarDinheiro(db, custom);
  return expirados;
}

// ---------- Polling + webhook (fallback um do outro) ----------
let socketAtual = null;
let pollingTimer = null;
let webhookServer = null;

async function rodadaPolling() {
  try {
    expirarPedidosVencidos({});
    if (!isMercadoPagoConfigured()) return;
    const pendentes = lerDinheiro().pedidos.filter(
      (p) => p.status === "aguardando_pagamento" && p.paymentId,
    );
    for (const pedido of pendentes.slice(0, 20)) {
      try {
        await conferirPedido(pedido.id, { socket: socketAtual });
      } catch (err) {
        warningLog(`[Dinheiro] Polling do pedido ${pedido.id}: ${err.message}`);
      }
    }
  } catch (err) {
    warningLog(`[Dinheiro] Polling: ${err.message}`);
  }
}

/**
 * Handler do webhook (testável sem subir servidor). Só aceita POST
 * em WEBHOOK_PATH, exige assinatura válida e NÃO confia no corpo:
 * busca o pagamento no MP antes de liberar. Retorna { status, corpo }.
 */
export async function tratarWebhookMP({ method, url, headers = {}, body = "" }, { custom, customAlugueis, socket, fetchImpl, env } = {}) {
  const caminho = String(url || "").split("?")[0];
  if (caminho !== WEBHOOK_PATH) return { status: 404, corpo: { erro: "nao_encontrado" } };
  if (method !== "POST") return { status: 405, corpo: { erro: "metodo" } };
  const secret = mercadoPagoWebhookSecret(env);
  if (!secret) return { status: 503, corpo: { erro: "webhook_nao_configurado" } };

  let payload = {};
  try {
    payload = JSON.parse(body || "{}");
  } catch {
    return { status: 400, corpo: { erro: "json_invalido" } };
  }
  const query = new URLSearchParams(String(url).split("?")[1] || "");
  const dataId = payload?.data?.id ?? query.get("data.id") ?? query.get("id");
  const assinaturaOk = validarAssinaturaWebhookMP({
    xSignature: headers["x-signature"],
    xRequestId: headers["x-request-id"],
    dataId,
    secret,
  });
  if (!assinaturaOk) return { status: 401, corpo: { erro: "assinatura_invalida" } };
  if (!dataId) return { status: 200, corpo: { ok: true, ignorado: true } };

  // Não confia no corpo: confirma status direto no Mercado Pago.
  const pagamento = await consultarPagamentoPix(String(dataId), { fetchImpl, env });
  const db = lerDinheiro(custom);
  const pedido =
    db.pedidos.find((p) => String(p.paymentId) === String(dataId)) ||
    db.pedidos.find((p) => p.id === pagamento.externalReference);
  if (!pedido) return { status: 200, corpo: { ok: true, ignorado: "pedido_desconhecido" } };
  const resultado = await aplicarStatusPagamento(pedido, pagamento, {
    custom,
    customAlugueis,
    socket,
  });
  return {
    status: 200,
    corpo: { ok: true, liberado: !!resultado.liberado, duplicado: !!resultado.duplicado },
  };
}

/**
 * Sobe webhook local + polling. O webhook escuta SÓ 127.0.0.1 por
 * padrão (porta MERCADOPAGO_WEBHOOK_PORT, 3417): pra receber do MP
 * de verdade precisa de domínio/subdomínio HTTPS com reverse proxy
 * apontando pra cá — até lá o polling confirma tudo. Nunca derruba
 * o bot: erro aqui só loga.
 */
export function iniciarDinheiro(socket) {
  socketAtual = socket || socketAtual;
  if (!pollingTimer) {
    pollingTimer = setInterval(rodadaPolling, 60_000);
    pollingTimer.unref?.();
    infoLog(
      `[Dinheiro] Polling Pix ativo (60s). Mercado Pago: ${isMercadoPagoConfigured() ? "configurado" : "SEM token (checkout em espera)"}.`,
    );
  }
  if (!webhookServer) {
    const porta = Number(process.env.MERCADOPAGO_WEBHOOK_PORT) || 3417;
    const bind = process.env.MERCADOPAGO_WEBHOOK_BIND || "127.0.0.1";
    webhookServer = http.createServer((req, res) => {
      const chunks = [];
      let tamanho = 0;
      req.on("data", (chunk) => {
        tamanho += chunk.length;
        if (tamanho > 64 * 1024) req.destroy();
        else chunks.push(chunk);
      });
      req.on("end", async () => {
        try {
          const { status, corpo } = await tratarWebhookMP(
            {
              method: req.method,
              url: req.url,
              headers: req.headers,
              body: Buffer.concat(chunks).toString("utf-8"),
            },
            { socket: socketAtual },
          );
          res.writeHead(status, { "Content-Type": "application/json" });
          res.end(JSON.stringify(corpo));
        } catch (err) {
          errorLog(`[Dinheiro] Webhook: ${err.message}`);
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ erro: "interno" }));
        }
      });
    });
    webhookServer.on("error", (err) => {
      warningLog(`[Dinheiro] Webhook não subiu (${bind}:${porta}): ${err.message}. Polling segue ativo.`);
      webhookServer = null;
    });
    webhookServer.listen(porta, bind, () => {
      infoLog(`[Dinheiro] Webhook MP local em http://${bind}:${porta}${WEBHOOK_PATH} (precisa proxy HTTPS público pra receber do MP).`);
    });
    webhookServer.unref?.();
  }
  return { polling: !!pollingTimer, webhook: !!webhookServer };
}
