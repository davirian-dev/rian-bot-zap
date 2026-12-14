import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  adicionarAoCarrinho,
  adicionarProduto,
  checkoutCarrinho,
  checkoutRenovacaoAluguel,
  conferirPedido,
  expirarPedidosVencidos,
  lerAlugueis,
  liberarPagamentoAprovado,
  pedidoPorId,
  salvarAlugueis,
  definirPrecoDiaAluguel,
  tratarWebhookMP,
  verCarrinho,
} from "../services/dinheiroService.js";
import {
  criarCobrancaPix,
  validarAssinaturaWebhookMP,
} from "../services/mercadoPagoPix.js";
import { isMenuSelectableId } from "../config/menuSelectable.js";

// Testes do lote dinheiro SÓ com mock do Mercado Pago — nenhuma
// cobrança real, nenhum token de produção.

function tmpDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dinheiro-"));
  return {
    custom: path.join(dir, "dinheiro.json"),
    customAlugueis: path.join(dir, "alugueis.json"),
  };
}

const ENV_COM_TOKEN = { MERCADOPAGO_ACCESS_TOKEN: "TEST-token-mock" };
const ENV_SEM_TOKEN = {};

// Mock da API do MP: POST cria cobrança pendente, GET devolve o
// status que o teste mandar em `estado.statusPorId`.
function mockMP(estado = { statusPorId: {}, chamadas: [] }) {
  let seq = 1000;
  const fetchImpl = async (url, opcoes = {}) => {
    estado.chamadas.push({ url, method: opcoes.method || "GET", body: opcoes.body });
    const responder = (status, data) => ({
      ok: status < 300,
      status,
      json: async () => data,
    });
    if (opcoes.method === "POST" && url.endsWith("/v1/payments")) {
      const body = JSON.parse(opcoes.body);
      const id = String(++seq);
      estado.statusPorId[id] = "pending";
      estado.ultimoBody = body;
      return responder(201, {
        id,
        status: "pending",
        transaction_amount: body.transaction_amount,
        external_reference: body.external_reference,
        date_of_expiration: body.date_of_expiration,
        point_of_interaction: {
          transaction_data: {
            qr_code: `000201-mock-copia-e-cola-${id}`,
            qr_code_base64: Buffer.from("png-mock").toString("base64"),
            ticket_url: "https://example.com/ticket",
          },
        },
      });
    }
    const match = url.match(/\/v1\/payments\/(\d+)$/);
    if (match && (opcoes.method || "GET") === "GET") {
      const id = match[1];
      const status = estado.statusPorId[id] || "pending";
      return responder(200, {
        id,
        status,
        external_reference: estado.referenciaPorId?.[id] || "",
        date_approved: status === "approved" ? new Date().toISOString() : null,
      });
    }
    if (match && opcoes.method === "PUT") {
      estado.statusPorId[match[1]] = "cancelled";
      return responder(200, { id: match[1], status: "cancelled" });
    }
    return responder(404, { message: "mock sem rota" });
  };
  return { fetchImpl, estado };
}

test("sem token: cobrança Pix não é criada e checkout explica ativação", async () => {
  const { custom } = tmpDb();
  await assert.rejects(
    criarCobrancaPix({ valor: 10, externalReference: "pedido-x", env: ENV_SEM_TOKEN }),
    (err) => err.code === "PIX_NAO_ATIVADO",
  );
  adicionarProduto(
    { nome: "E-book", preco: "47,00", descricao: "PDF", entregaTipo: "digital", entregaTexto: "https://link" },
    custom,
  );
  adicionarAoCarrinho("user1", 1, 1, custom);
  const resultado = await checkoutCarrinho(
    { userId: "user1", userJid: "user1@s.whatsapp.net" },
    { custom, env: ENV_SEM_TOKEN },
  );
  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, "pix_nao_ativado");
  // Carrinho preservado, nenhum pedido inventado.
  assert.equal(verCarrinho("user1", custom).total, 47);
});

test("checkout da loja com mock: QR, pedido aguardando, pagamento libera entrega 1x só", async () => {
  const { custom, customAlugueis } = tmpDb();
  const { fetchImpl, estado } = mockMP();
  adicionarProduto(
    { nome: "E-book", preco: 47, descricao: "PDF", entregaTipo: "digital", entregaTexto: "https://link-secreto" },
    custom,
  );
  adicionarProduto(
    { nome: "Consultoria", preco: 100, descricao: "1h", entregaTipo: "manual" },
    custom,
  );
  adicionarAoCarrinho("user1", 1, 1, custom);
  adicionarAoCarrinho("user1", 2, 1, custom);

  const checkout = await checkoutCarrinho(
    { userId: "user1", userJid: "user1@s.whatsapp.net", nome: "Teste" },
    { custom, fetchImpl, env: ENV_COM_TOKEN },
  );
  assert.equal(checkout.ok, true);
  assert.equal(checkout.pedido.total, 147);
  assert.equal(checkout.pedido.status, "aguardando_pagamento");
  assert.match(checkout.cobranca.qrCode, /copia-e-cola/);
  assert.ok(checkout.cobranca.qrCodeBase64);
  assert.equal(estado.ultimoBody.payment_method_id, "pix");
  assert.equal(verCarrinho("user1", custom).itens.length, 0);

  // Ainda pendente: conferir não libera.
  const pendente = await conferirPedido(checkout.pedido.id, {
    custom, customAlugueis, fetchImpl, env: ENV_COM_TOKEN,
  });
  assert.equal(pendente.pedido.status, "aguardando_pagamento");

  // Pagou: libera digital pro cliente + avisa dono do manual.
  estado.statusPorId[checkout.pedido.paymentId] = "approved";
  const liberado = await conferirPedido(checkout.pedido.id, {
    custom, customAlugueis, fetchImpl, env: ENV_COM_TOKEN,
  });
  assert.equal(liberado.liberado, true);
  assert.equal(liberado.pedido.status, "manual_pendente");

  // Duplicado (webhook repetido / polling de novo): NÃO libera 2x.
  const duplicado = await liberarPagamentoAprovado(
    { paymentId: checkout.pedido.paymentId, externalReference: checkout.pedido.id },
    { custom, customAlugueis },
  );
  assert.equal(duplicado.liberado, false);
  assert.equal(duplicado.duplicado, true);
});

test("webhook: assinatura válida libera, inválida é 401, repetido não duplica", async () => {
  const { custom, customAlugueis } = tmpDb();
  const { fetchImpl, estado } = mockMP();
  const secret = "segredo-webhook-mock";
  const env = { ...ENV_COM_TOKEN, MERCADOPAGO_WEBHOOK_SECRET: secret };
  adicionarProduto(
    { nome: "Pack", preco: 10, entregaTipo: "digital", entregaTexto: "entrega-pack" },
    custom,
  );
  adicionarAoCarrinho("user2", 1, 1, custom);
  const checkout = await checkoutCarrinho(
    { userId: "user2", userJid: "user2@s.whatsapp.net" },
    { custom, fetchImpl, env },
  );
  const paymentId = checkout.pedido.paymentId;
  estado.statusPorId[paymentId] = "approved";

  const assinar = (ts, requestId) =>
    crypto
      .createHmac("sha256", secret)
      .update(`id:${paymentId};request-id:${requestId};ts:${ts};`)
      .digest("hex");
  const ts = "1700000000";
  const body = JSON.stringify({ type: "payment", data: { id: paymentId } });

  // Assinatura inválida: 401 e nada libera.
  const invalido = await tratarWebhookMP(
    {
      method: "POST",
      url: "/webhook/mercadopago",
      headers: { "x-signature": `ts=${ts},v1=${"0".repeat(64)}`, "x-request-id": "req-1" },
      body,
    },
    { custom, customAlugueis, fetchImpl, env },
  );
  assert.equal(invalido.status, 401);
  assert.equal(pedidoPorId(checkout.pedido.id, custom).status, "aguardando_pagamento");

  // Válida: libera.
  const valido = await tratarWebhookMP(
    {
      method: "POST",
      url: "/webhook/mercadopago",
      headers: { "x-signature": `ts=${ts},v1=${assinar(ts, "req-1")}`, "x-request-id": "req-1" },
      body,
    },
    { custom, customAlugueis, fetchImpl, env },
  );
  assert.equal(valido.status, 200);
  assert.equal(valido.corpo.liberado, true);
  assert.equal(pedidoPorId(checkout.pedido.id, custom).status, "entregue");

  // Repetida (MP reenvia): 200, duplicado, sem liberar de novo.
  const repetido = await tratarWebhookMP(
    {
      method: "POST",
      url: "/webhook/mercadopago",
      headers: { "x-signature": `ts=${ts},v1=${assinar(ts, "req-1")}`, "x-request-id": "req-1" },
      body,
    },
    { custom, customAlugueis, fetchImpl, env },
  );
  assert.equal(repetido.status, 200);
  assert.equal(repetido.corpo.liberado, false);
  assert.equal(repetido.corpo.duplicado, true);

  // Rota errada e sem secret: 404 / 503 (polling cobre).
  assert.equal(
    (await tratarWebhookMP({ method: "POST", url: "/outra", headers: {}, body }, { custom, env })).status,
    404,
  );
  assert.equal(
    (await tratarWebhookMP({ method: "POST", url: "/webhook/mercadopago", headers: {}, body }, { custom, env: ENV_COM_TOKEN })).status,
    503,
  );
  assert.equal(
    validarAssinaturaWebhookMP({ xSignature: `ts=${ts},v1=${assinar(ts, "r")}`, xRequestId: "r", dataId: paymentId, secret }),
    true,
  );
});

test("expiração: pedido vencido vira expirado e não libera", async () => {
  const { custom, customAlugueis } = tmpDb();
  const { fetchImpl } = mockMP();
  adicionarProduto({ nome: "Item", preco: 5, entregaTipo: "manual" }, custom);
  adicionarAoCarrinho("user3", 1, 1, custom);
  const checkout = await checkoutCarrinho(
    { userId: "user3", userJid: "user3@s.whatsapp.net" },
    { custom, fetchImpl, env: ENV_COM_TOKEN },
  );
  const depois = checkout.pedido.expiraEm + 1000;
  assert.equal(expirarPedidosVencidos({ custom, agora: depois }), 1);
  assert.equal(pedidoPorId(checkout.pedido.id, custom).status, "expirado");
  void customAlugueis;
});

test("renovação de aluguel via Pix (mock): só grupo com registro, libera automático 1x", async () => {
  const { custom, customAlugueis } = tmpDb();
  const { fetchImpl, estado } = mockMP();
  definirPrecoDiaAluguel("1,00", custom);

  // Grupo sem registro (tipo Club): nada é cobrado.
  const semRegistro = await checkoutRenovacaoAluguel(
    { grupoJid: "111@g.us", userId: "u", dias: 30 },
    { custom, customAlugueis, fetchImpl, env: ENV_COM_TOKEN },
  );
  assert.equal(semRegistro.ok, false);
  assert.equal(semRegistro.motivo, "sem_aluguel");
  assert.equal(estado.chamadas.length, 0);

  // Grupo alugado vencido: gera Pix de 30 dias e, ao pagar, renova.
  const vencidoEm = Date.now() - 86400000;
  salvarAlugueis({ "222@g.us": { expiraEm: vencidoEm, ativadoEm: vencidoEm - 30 * 86400000 } }, customAlugueis);
  const checkout = await checkoutRenovacaoAluguel(
    { grupoJid: "222@g.us", userId: "u", userJid: "u@s.whatsapp.net", dias: 30 },
    { custom, customAlugueis, fetchImpl, env: ENV_COM_TOKEN },
  );
  assert.equal(checkout.ok, true);
  assert.equal(checkout.pedido.total, 30);

  estado.statusPorId[checkout.pedido.paymentId] = "approved";
  const liberado = await conferirPedido(checkout.pedido.id, {
    custom, customAlugueis, fetchImpl, env: ENV_COM_TOKEN,
  });
  assert.equal(liberado.liberado, true);
  const novoVencimento = lerAlugueis(customAlugueis)["222@g.us"].expiraEm;
  assert.ok(novoVencimento > Date.now() + 29 * 86400000);

  // Duplicado não soma dias de novo.
  const duplicado = await liberarPagamentoAprovado(
    { paymentId: checkout.pedido.paymentId },
    { custom, customAlugueis },
  );
  assert.equal(duplicado.duplicado, true);
  assert.equal(lerAlugueis(customAlugueis)["222@g.us"].expiraEm, novoVencimento);
});

test("ids tocáveis da loja passam na whitelist; forjado não", () => {
  assert.equal(isMenuSelectableId("!menuloja"), true);
  assert.equal(isMenuSelectableId("!loja"), true);
  assert.equal(isMenuSelectableId("!loja ver 3"), true);
  assert.equal(isMenuSelectableId("!loja finalizar"), true);
  assert.equal(isMenuSelectableId("!carrinho"), true);
  assert.equal(isMenuSelectableId("!menudono"), false);
  assert.equal(isMenuSelectableId("!loja ver 3; rm -rf"), false);
  assert.equal(isMenuSelectableId("!exec ls"), false);
});
