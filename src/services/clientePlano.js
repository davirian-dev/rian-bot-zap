/**
 * Plano do cliente de aluguel (Básico/Médio/Completo) por grupo/número.
 *
 * O perfil da instância (BOT_PROFILE) decide os módulos que a instância
 * enxerga; o plano do grupo decide o que AQUELE cliente contratou dentro
 * da instância. Menu do cliente e gate de comando usam os dois juntos:
 * comando só aparece/roda se o módulo está no perfil E o plano cobre.
 *
 * Estado em database/cliente-grupos.json (fora do Git): plano, nome do
 * negócio, chave Pix do cliente, catálogo, horários e agendamentos.
 * Chave Pix nunca é inventada nem impressa inteira — só a que o admin
 * do grupo configurou, mascarada em qualquer status.
 */
import fs from "node:fs";
import path from "node:path";
import { DATABASE_DIR } from "../config.js";
import { ACTIVE_PROFILE } from "../config/profile.js";

export const PLANOS_CLIENTE = Object.freeze({
  basico: Object.freeze({
    id: "basico",
    nome: "Básico",
    preco: "R$14,90/mês",
    modulos: Object.freeze(["core", "midia"]),
  }),
  medio: Object.freeze({
    id: "medio",
    nome: "Médio",
    preco: "R$19,90/mês",
    modulos: Object.freeze(["core", "midia", "jogos", "futebol", "gamer"]),
  }),
  completo: Object.freeze({
    id: "completo",
    nome: "Completo",
    preco: "R$49,90/mês",
    modulos: Object.freeze(["core", "midia", "jogos", "futebol", "gamer", "ia", "dinheiro", "dev"]),
  }),
});

const ORDEM_PLANO = { basico: 1, medio: 2, completo: 3 };

// Comando que exige plano mínimo, além do módulo do perfil.
const PLANO_MINIMO_COMANDO = {
  // Completo: IA + loja/atendimento comercial
  catalogo: "completo",
  agendar: "completo",
  cobrar: "completo",
  faq: "completo",
  ia: "completo",
  menuia: "completo",
  resumo: "completo",
  transcrever: "completo",
  comprovante: "completo",
  loja: "completo",
  menuloja: "completo",
  carrinho: "completo",
  pagamento: "completo",
  produto: "completo",
  oferta: "completo",
  achadinhos: "completo",
  // Médio+: relatório e diversão
  relatorio: "medio",
  jogos: "medio",
  menujogos: "medio",
  menufutebol: "medio",
  menugamer: "medio",
};

const PERFIS_CLIENTE = new Set(["aluguel", "aluguel-pro", "demo"]);

function dbPath(custom) {
  return custom || process.env.CLIENTE_DATABASE_PATH || path.join(DATABASE_DIR, "cliente-grupos.json");
}
function usoPath(custom) {
  return custom || process.env.USO_GRUPOS_DATABASE_PATH || path.join(DATABASE_DIR, "uso-grupos.json");
}
function lerJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8")) || fallback;
  } catch {
    return fallback;
  }
}
function salvarJson(file, dados) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(dados, null, 2), "utf-8");
  fs.renameSync(tmp, file);
}

export function ehPerfilCliente(profile = ACTIVE_PROFILE) {
  return PERFIS_CLIENTE.has(profile?.id);
}

export function normalizarPlano(valor) {
  const p = String(valor || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (p === "basico") return "basico";
  if (p === "medio") return "medio";
  if (p === "completo" || p === "pro") return "completo";
  return null;
}

/** Plano padrão quando o grupo ainda não tem config: pelo perfil da instância. */
export function planoPadraoDoPerfil(profile = ACTIVE_PROFILE) {
  if (profile?.id === "aluguel") return "basico";
  if (profile?.id === "aluguel-pro" || profile?.id === "demo") return "completo";
  return null;
}

export function configClienteGrupo(remoteJid, custom) {
  const dados = lerJson(dbPath(custom), {});
  const cfg = dados[remoteJid] || {};
  return {
    plano: normalizarPlano(cfg.plano) || planoPadraoDoPerfil(),
    negocio: String(cfg.negocio || "").trim(),
    chavePix: String(cfg.chavePix || "").trim(),
    nomePix: String(cfg.nomePix || "").trim(),
    cidadePix: String(cfg.cidadePix || "").trim(),
    catalogo: Array.isArray(cfg.catalogo) ? cfg.catalogo : [],
    horarios: Array.isArray(cfg.horarios) ? cfg.horarios : [],
    agendamentos: Array.isArray(cfg.agendamentos) ? cfg.agendamentos : [],
  };
}

export function definirConfigClienteGrupo(remoteJid, patch, custom) {
  const dados = lerJson(dbPath(custom), {});
  const atual = configClienteGrupo(remoteJid, custom);
  const novo = { ...atual, ...patch };
  if (patch.plano !== undefined) novo.plano = normalizarPlano(patch.plano) || atual.plano;
  dados[remoteJid] = novo;
  salvarJson(dbPath(custom), dados);
  return novo;
}

export function planoDoGrupo(remoteJid, custom) {
  return configClienteGrupo(remoteJid, custom).plano;
}

export function planoCobre(plano, planoMinimo) {
  if (!planoMinimo) return true;
  return (ORDEM_PLANO[plano] || 0) >= (ORDEM_PLANO[planoMinimo] || 99);
}

/**
 * Gate de plano: só vale em perfil de cliente (aluguel/aluguel-pro/demo).
 * Fora dele (club/tudo/futebol/gamer) nada muda. Dono do bot não passa
 * por aqui — quem chama decide a isenção.
 */
export function comandoPermitidoNoPlano(commandName, remoteJid, { profile = ACTIVE_PROFILE, custom } = {}) {
  if (!ehPerfilCliente(profile)) return { permitido: true };
  const nome = String(commandName || "").trim().toLowerCase();
  const minimo = PLANO_MINIMO_COMANDO[nome];
  if (!minimo) return { permitido: true };
  const plano = planoDoGrupo(remoteJid, custom);
  if (planoCobre(plano, minimo)) return { permitido: true, plano };
  return { permitido: false, plano, planoMinimo: minimo };
}

export function modulosDoPlano(plano) {
  return PLANOS_CLIENTE[plano]?.modulos || [];
}

// ---------- Catálogo do cliente ----------

export const LIMITE_CATALOGO = 50;

export function listarCatalogo(remoteJid, custom) {
  return configClienteGrupo(remoteJid, custom).catalogo;
}

export function adicionarItemCatalogo(remoteJid, { nome, preco, descricao }, custom) {
  const cfg = configClienteGrupo(remoteJid, custom);
  if (cfg.catalogo.length >= LIMITE_CATALOGO) {
    return { ok: false, motivo: "limite" };
  }
  const item = {
    nome: String(nome || "").trim().slice(0, 80),
    preco: Math.round(Number(preco) * 100) / 100,
    descricao: String(descricao || "").trim().slice(0, 200),
  };
  if (!item.nome || !(item.preco > 0)) return { ok: false, motivo: "dados" };
  cfg.catalogo.push(item);
  definirConfigClienteGrupo(remoteJid, { catalogo: cfg.catalogo }, custom);
  return { ok: true, item, total: cfg.catalogo.length };
}

export function removerItemCatalogo(remoteJid, numero, custom) {
  const cfg = configClienteGrupo(remoteJid, custom);
  const idx = Number(numero) - 1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= cfg.catalogo.length) return null;
  const [removido] = cfg.catalogo.splice(idx, 1);
  definirConfigClienteGrupo(remoteJid, { catalogo: cfg.catalogo }, custom);
  return removido;
}

/** Contexto textual do catálogo pra IA/FAQ — só o que o cliente cadastrou. */
export function contextoCatalogo(remoteJid, custom) {
  const cfg = configClienteGrupo(remoteJid, custom);
  if (!cfg.catalogo.length) return "";
  const linhas = cfg.catalogo.map(
    (i) => `- ${i.nome}: R$ ${i.preco.toFixed(2).replace(".", ",")}${i.descricao ? ` (${i.descricao})` : ""}`,
  );
  return `Catálogo${cfg.negocio ? ` de ${cfg.negocio}` : ""}:\n${linhas.join("\n")}`;
}

// ---------- Agendamento simples ----------

export const LIMITE_HORARIOS = 30;
export const LIMITE_AGENDAMENTOS = 100;

export function listarHorarios(remoteJid, custom) {
  return configClienteGrupo(remoteJid, custom).horarios;
}

export function adicionarHorario(remoteJid, texto, custom) {
  const cfg = configClienteGrupo(remoteJid, custom);
  const horario = String(texto || "").trim().slice(0, 80);
  if (!horario) return { ok: false, motivo: "dados" };
  if (cfg.horarios.length >= LIMITE_HORARIOS) return { ok: false, motivo: "limite" };
  if (cfg.horarios.some((h) => h.toLowerCase() === horario.toLowerCase())) {
    return { ok: false, motivo: "duplicado" };
  }
  cfg.horarios.push(horario);
  definirConfigClienteGrupo(remoteJid, { horarios: cfg.horarios }, custom);
  return { ok: true, total: cfg.horarios.length };
}

export function removerHorario(remoteJid, numero, custom) {
  const cfg = configClienteGrupo(remoteJid, custom);
  const idx = Number(numero) - 1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= cfg.horarios.length) return null;
  const [removido] = cfg.horarios.splice(idx, 1);
  definirConfigClienteGrupo(remoteJid, { horarios: cfg.horarios }, custom);
  return removido;
}

export function listarAgendamentos(remoteJid, custom) {
  return configClienteGrupo(remoteJid, custom).agendamentos;
}

export function pedirAgendamento(remoteJid, { userLid, nome, horario }, custom) {
  const cfg = configClienteGrupo(remoteJid, custom);
  const ativos = cfg.agendamentos.filter((a) => a.status !== "cancelado");
  if (ativos.length >= LIMITE_AGENDAMENTOS) return { ok: false, motivo: "limite" };
  const agendamento = {
    id: `ag-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
    userLid: String(userLid || ""),
    nome: String(nome || "").trim().slice(0, 60),
    horario: String(horario || "").trim().slice(0, 80),
    status: "pendente",
    criadoEm: Date.now(),
  };
  if (!agendamento.horario) return { ok: false, motivo: "dados" };
  cfg.agendamentos.push(agendamento);
  definirConfigClienteGrupo(remoteJid, { agendamentos: cfg.agendamentos }, custom);
  return { ok: true, agendamento, numero: cfg.agendamentos.length };
}

export function atualizarAgendamento(remoteJid, numero, patch, custom) {
  const cfg = configClienteGrupo(remoteJid, custom);
  const idx = Number(numero) - 1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= cfg.agendamentos.length) return null;
  cfg.agendamentos[idx] = { ...cfg.agendamentos[idx], ...patch };
  definirConfigClienteGrupo(remoteJid, { agendamentos: cfg.agendamentos }, custom);
  return cfg.agendamentos[idx];
}

// ---------- Pix BR Code (copia-e-cola) ----------

function crc16Ccitt(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function campoPix(id, valor) {
  const v = String(valor);
  return `${id}${String(v.length).padStart(2, "0")}${v}`;
}

function limparTextoPix(texto, max) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .trim()
    .slice(0, max);
}

/**
 * Gera BR Code estático. Chave/valor/nome vêm de quem chama (config do
 * cliente) — nada é inventado aqui. Retorna null se faltar dado válido.
 */
export function gerarBrCodePix({ chave, valor, nome, cidade, descricao, txid }) {
  const chaveLimpa = String(chave || "").trim();
  const valorNum = Math.round(Number(valor) * 100) / 100;
  if (!chaveLimpa || !(valorNum > 0)) return null;

  const merchantAccount =
    campoPix("00", "br.gov.bcb.pix") +
    campoPix("01", chaveLimpa) +
    (descricao ? campoPix("02", limparTextoPix(descricao, 72)) : "");

  const payloadSemCrc =
    campoPix("00", "01") +
    campoPix("26", merchantAccount) +
    campoPix("52", "0000") +
    campoPix("53", "986") +
    campoPix("54", valorNum.toFixed(2)) +
    campoPix("58", "BR") +
    campoPix("59", limparTextoPix(nome, 25) || "RECEBEDOR") +
    campoPix("60", limparTextoPix(cidade, 15) || "BRASIL") +
    campoPix("62", campoPix("05", limparTextoPix(txid, 25).replace(/ /g, "") || "***")) +
    "6304";

  return payloadSemCrc + crc16Ccitt(payloadSemCrc);
}

/** Confere CRC e extrai campos principais — usado em teste e validação. */
export function analisarBrCodePix(payload) {
  const texto = String(payload || "").trim();
  if (texto.length < 8) return { valido: false };
  const crcInformado = texto.slice(-4).toUpperCase();
  const crcCalculado = crc16Ccitt(texto.slice(0, -4));
  const campos = {};
  let i = 0;
  while (i + 4 <= texto.length - 4) {
    const id = texto.slice(i, i + 2);
    const tamanho = Number(texto.slice(i + 2, i + 4));
    if (!Number.isInteger(tamanho) || tamanho < 0) break;
    campos[id] = texto.slice(i + 4, i + 4 + tamanho);
    i += 4 + tamanho;
  }
  return {
    valido: crcInformado === crcCalculado,
    crcInformado,
    crcCalculado,
    valor: campos["54"] ? Number(campos["54"]) : null,
    nome: campos["59"] || "",
    cidade: campos["60"] || "",
    conta: campos["26"] || "",
  };
}

export function mascararChavePix(chave) {
  const c = String(chave || "").trim();
  if (!c) return "";
  if (c.length <= 6) return "***";
  return `${c.slice(0, 3)}***${c.slice(-3)}`;
}

// ---------- Uso por grupo (agregado, sem dado pessoal) ----------

export function registrarUsoGrupo(remoteJid, commandName, custom, agora = new Date()) {
  if (!remoteJid || !commandName) return;
  const dados = lerJson(usoPath(custom), {});
  const dia = agora.toISOString().slice(0, 10);
  dados[remoteJid] = dados[remoteJid] || {};
  dados[remoteJid][dia] = dados[remoteJid][dia] || {};
  dados[remoteJid][dia][commandName] = (dados[remoteJid][dia][commandName] || 0) + 1;
  // Poda: mantém só os últimos 31 dias por grupo.
  const dias = Object.keys(dados[remoteJid]).sort();
  while (dias.length > 31) delete dados[remoteJid][dias.shift()];
  salvarJson(usoPath(custom), dados);
}

export function relatorioUsoGrupo(remoteJid, { dias = 7, custom, agora = new Date() } = {}) {
  const dados = lerJson(usoPath(custom), {});
  const porDia = dados[remoteJid] || {};
  const totais = {};
  let total = 0;
  for (let d = 0; d < dias; d++) {
    const data = new Date(agora.getTime() - d * 86400000).toISOString().slice(0, 10);
    for (const [cmd, n] of Object.entries(porDia[data] || {})) {
      totais[cmd] = (totais[cmd] || 0) + n;
      total += n;
    }
  }
  const ranking = Object.entries(totais)
    .map(([comando, usos]) => ({ comando, usos }))
    .sort((a, b) => b.usos - a.usos);
  return { dias, total, ranking };
}
