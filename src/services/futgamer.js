// FutGamer (comunidade gamer/fut do Davi) rodando na MESMA instância do
// Club Casalzaum, com namespace totalmente separado:
// - allowlist de grupos em database/futgamer-groups.json (nasce VAZIA);
// - dados próprios em database/futgamer-*.json (nunca mistura com Club);
// - XP/patentes/moedas só contam em JID FutGamer e com a flag de XP ligada
//   (nasce desligada); jornal e giro nascem desligados por env.
// Sem JID configurado, nada aqui envia mensagem nem conta ponto.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveCommandModules } from "../config/moduleRegistry.js";
import { infoLog, warningLog } from "../utils/logger.js";
import { nivelDe } from "./levelingService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATABASE_DIR = path.resolve(__dirname, "../../database");

export const FUTGAMER_MODULOS_PERMITIDOS = Object.freeze([
  "core",
  "gamer",
  "futebol",
  "jogos",
  "midia",
]);

// Risco/comercial: nunca em sala FutGamer, nem pro dono (revelar segue
// escondido owner-only e fora de menu, como sempre foi).
export const FUTGAMER_COMANDOS_RISCO = new Set([
  "revelar",
  "debug-revelar",
  "hidetag",
  "divulgar",
  "exec",
  "raw-message",
  "ficha",
  "chamar-perfil-pv",
  "aprovar-comunidade",
  "responder-pendentes",
  "test-canal",
  "pedidos",
]);

// +18 que mora dentro de módulos permitidos (jogos/core): bloqueado à parte.
export const FUTGAMER_COMANDOS_HOT = new Set([
  "dadoerotico",
  "fetiche",
  "roleta-fetiches",
  "forcahot",
  "garrafahot",
  "fariaounaofaria",
  "faria",
  "drink",
  "ngl",
  "verdadeoudesafio",
  "roleta",
  "shippar",
  "batebola",
  "matchcollab",
  "contoerotico",
  "desafiohot",
  "quizliberal",
  "vip",
  "pack3",
  "pix10",
  "pix69",
  "kamaclub",
  "beijar",
  "confissao",
  "eununca",
  "voceprefere",
  "quemtem",
  "dinamica",
  "flerteanonimo",
  "roletahot",
  "termohot",
  "stophot",
  "quemtemhot",
  "contohot",
  "beijarhot",
  "beijohot",
  "morder",
  "mordida",
  "abracarhot",
]);

// Comandos do Club que ganham versão FutGamer dentro do próprio comando
// (!perfil vira perfil do jogador, !carteira vira moedas FutGamer).
const FUTGAMER_COMANDOS_ADAPTADOS = new Set(["perfil", "profile", "carteira", "moedas", "saldo"]);

function databaseDir(opts = {}) {
  return opts.dir || process.env.FUTGAMER_DATABASE_DIR || DEFAULT_DATABASE_DIR;
}

function arquivo(nome, opts = {}) {
  return path.join(databaseDir(opts), nome);
}

function lerJson(nome, fallback, opts = {}) {
  try {
    const raw = fs.readFileSync(arquivo(nome, opts), "utf-8");
    const parsed = JSON.parse(raw || "null");
    return parsed ?? structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}

function salvarJson(nome, dados, opts = {}) {
  const destino = arquivo(nome, opts);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  const tmp = `${destino}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(dados, null, 2), "utf-8");
  fs.renameSync(tmp, destino);
}

const CONFIG_PADRAO = { grupos: [], flags: { xp: false, jornal: false } };

export function lerConfigFutGamer(opts = {}) {
  if (opts.config) return normalizarConfig(opts.config);
  const config = normalizarConfig(lerJson("futgamer-groups.json", CONFIG_PADRAO, opts));
  // Primeira leitura cria o arquivo (allowlist vazia, flags desligadas) pra
  // ficar óbvio onde ligar quando os grupos entrarem.
  if (!fs.existsSync(arquivo("futgamer-groups.json", opts))) {
    try {
      salvarJson("futgamer-groups.json", config, opts);
    } catch {}
  }
  return config;
}

function normalizarConfig(raw) {
  const grupos = Array.isArray(raw?.grupos)
    ? raw.grupos.map((g) => String(g || "").trim()).filter((g) => g.endsWith("@g.us"))
    : [];
  return {
    grupos: [...new Set(grupos)],
    flags: {
      xp: raw?.flags?.xp === true,
      jornal: raw?.flags?.jornal === true,
    },
  };
}

export function ehGrupoFutGamer(jid, opts = {}) {
  if (!jid || !String(jid).endsWith("@g.us")) return false;
  return lerConfigFutGamer(opts).grupos.includes(String(jid));
}

export function listarGruposFutGamer(opts = {}) {
  return lerConfigFutGamer(opts).grupos;
}

export function futGamerXpLigado(opts = {}) {
  const env = opts.env || process.env;
  if (env.FUTGAMER_XP_ENABLED === "1") return true;
  if (env.FUTGAMER_XP_ENABLED === "0") return false;
  return lerConfigFutGamer(opts).flags.xp === true;
}

export function futGamerJornalLigado(opts = {}) {
  const env = opts.env || process.env;
  if (env.FUTGAMER_JORNAL_ENABLED === "1") return true;
  if (env.FUTGAMER_JORNAL_ENABLED === "0") return false;
  return lerConfigFutGamer(opts).flags.jornal === true;
}

/**
 * Grupo oficial do Club: database/club-groups.json (se existir) + grupos que
 * o tracker já mapeou em contatos-grupos.json + env CLUB_GROUP_JIDS /
 * DAILY_DIGEST_JIDS. Grupo FutGamer nunca é Club, mesmo se um nome parecido
 * ("Geral | ...") tiver entrado no tracker antes do gate.
 */
export function ehGrupoClub(jid, opts = {}) {
  if (!jid || !String(jid).endsWith("@g.us")) return false;
  if (ehGrupoFutGamer(jid, opts)) return false;

  const env = opts.env || process.env;
  const envJids = `${env.CLUB_GROUP_JIDS || ""},${env.DAILY_DIGEST_JIDS || ""}`
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (envJids.includes(String(jid))) return true;

  const clubConfig = lerJson("club-groups.json", { grupos: [] }, opts);
  const clubGrupos = Array.isArray(clubConfig?.grupos) ? clubConfig.grupos : clubConfig;
  if (Array.isArray(clubGrupos) && clubGrupos.includes(String(jid))) return true;

  const contatos = lerJson("contatos-grupos.json", [], opts);
  return Array.isArray(contatos) && contatos.some((c) => c?.grupoId === String(jid));
}

/**
 * Gate por comunidade: em sala FutGamer só roda gamer/futebol/jogos/midia/
 * core (+ comandos novos FutGamer, que moram nesses módulos). Club, +18,
 * IA, dev, dinheiro e risco ficam fora, mesmo no perfil "tudo".
 */
export function comandoPermitidoFutGamer(command, filePath = "", subArg = "") {
  const nome = String(command?.name || "").trim().toLowerCase();
  const aliases = (Array.isArray(command?.commands) ? command.commands : [])
    .map((item) => String(item || "").trim().toLowerCase())
    .filter(Boolean);
  const chaves = [nome, ...aliases].filter(Boolean);

  if (chaves.some((chave) => FUTGAMER_COMANDOS_RISCO.has(chave))) {
    return { permitido: false, motivo: "risco" };
  }
  if (chaves.some((chave) => FUTGAMER_COMANDOS_HOT.has(chave))) {
    return { permitido: false, motivo: "hot" };
  }
  const sub = String(subArg || "").trim().toLowerCase();
  if (
    ["termo", "stop", "quemtem", "historia"].includes(nome) &&
    ["hot", "liberal", "+18"].includes(sub)
  ) {
    return { permitido: false, motivo: "hot" };
  }
  if (chaves.some((chave) => FUTGAMER_COMANDOS_ADAPTADOS.has(chave))) {
    return { permitido: true, motivo: "adaptado" };
  }

  const modulos = resolveCommandModules(command, filePath);
  const permitido = modulos.some((mod) => FUTGAMER_MODULOS_PERMITIDOS.includes(mod));
  return { permitido, motivo: permitido ? "modulo" : `modulo:${modulos.join(",")}` };
}

// ---------------------------------------------------------------- identidade

/** Chave pública do jogador: hash curto, sem expor telefone/LID. */
export function hashJogador(idOuJid) {
  const digits = String(idOuJid || "").replace(/\D/g, "");
  if (!digits) return "";
  return `fg-${createHash("sha256").update(digits).digest("hex").slice(0, 16)}`;
}

function limparTexto(valor, max = 40) {
  return String(valor || "")
    .replace(/[@\u200e\u200f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

// ------------------------------------------------------------------ patentes

// Mesmos marcos de mensagens do Club (50/200/500/1000/2000), contando só
// salas FutGamer. Noob é a patente de entrada; aos 2000 vira o título
// completo "Lenda da FutGamer".
export const PATENTES_FUTGAMER = Object.freeze([
  { min: 2000, nome: "Lenda da FutGamer", emoji: "👑" },
  { min: 1000, nome: "Lenda", emoji: "🔥" },
  { min: 500, nome: "Craque", emoji: "💎" },
  { min: 200, nome: "Titular", emoji: "⚡" },
  { min: 50, nome: "Resenha", emoji: "✨" },
  { min: 0, nome: "Noob", emoji: "🎮" },
]);

export function patenteFutGamer(totalMensagens) {
  const total = Math.max(0, Number(totalMensagens) || 0);
  const atual = PATENTES_FUTGAMER.find((p) => total >= p.min) || PATENTES_FUTGAMER.at(-1);
  const proxima = [...PATENTES_FUTGAMER].reverse().find((p) => total < p.min) || null;
  return {
    nome: atual.nome,
    emoji: atual.emoji,
    rotulo: `${atual.emoji} ${atual.nome}`,
    proxima: proxima
      ? { nome: proxima.nome, emoji: proxima.emoji, faltam: proxima.min - total }
      : null,
  };
}

// ------------------------------------------------------------------- datas BR

function numeroSemana(d) {
  const data = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  data.setUTCDate(data.getUTCDate() + 4 - (data.getUTCDay() || 7));
  const inicioAno = new Date(Date.UTC(data.getUTCFullYear(), 0, 1));
  return Math.ceil(((data - inicioAno) / 86400000 + 1) / 7);
}

export function chavesDataBRFutGamer(agora = new Date()) {
  const diaKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
  const [ano, mes, dia] = diaKey.split("-").map(Number);
  const dataBR = new Date(Date.UTC(ano, mes - 1, dia));
  return { diaKey, semanaKey: `${ano}-W${numeroSemana(dataBR)}`, ano, mes, dia };
}

function agoraBR(agora = new Date()) {
  return new Date(agora.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
}

// ----------------------------------------------------------------- jogadores

const CAMPOS_JOGADOR = ["nick", "jogo", "plataforma", "bairro", "time", "posicao", "nascimento"];

export function lerJogadoresFutGamer(opts = {}) {
  const dados = lerJson("futgamer-jogadores.json", { jogadores: {} }, opts);
  return dados?.jogadores && typeof dados.jogadores === "object" ? dados.jogadores : {};
}

function salvarJogadoresFutGamer(jogadores, opts = {}) {
  salvarJson("futgamer-jogadores.json", { jogadores }, opts);
}

export function normalizarNascimento(valor) {
  const match = String(valor || "").trim().match(/^(\d{1,2})[/-](\d{1,2})(?:[/-]\d{2,4})?$/);
  if (!match) return "";
  const dia = Number(match[1]);
  const mes = Number(match[2]);
  if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return "";
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
}

export function salvarJogadorFutGamer(idOuJid, dados, opts = {}) {
  const hash = hashJogador(idOuJid);
  if (!hash) return null;
  const jogadores = lerJogadoresFutGamer(opts);
  const anterior = jogadores[hash] || {};
  const jogador = { ...anterior };
  for (const campo of CAMPOS_JOGADOR) {
    if (dados?.[campo] === undefined) continue;
    jogador[campo] =
      campo === "nascimento"
        ? normalizarNascimento(dados[campo])
        : limparTexto(dados[campo], campo === "nick" ? 30 : 40);
  }
  jogador.aparicoesJornal = Number(anterior.aparicoesJornal) || 0;
  jogador.criadoEm = anterior.criadoEm || new Date().toISOString();
  jogador.atualizadoEm = new Date().toISOString();
  jogadores[hash] = jogador;
  salvarJogadoresFutGamer(jogadores, opts);
  return { hash, ...jogador };
}

export function obterJogadorFutGamer(idOuJid, opts = {}) {
  const hash = String(idOuJid || "").startsWith("fg-") ? String(idOuJid) : hashJogador(idOuJid);
  const jogador = lerJogadoresFutGamer(opts)[hash];
  return jogador ? { hash, ...jogador } : null;
}

export function buscarJogadorFutGamerPorNick(nick, opts = {}) {
  const alvo = limparTexto(nick, 30).toLowerCase();
  if (!alvo) return null;
  const entrada = Object.entries(lerJogadoresFutGamer(opts)).find(
    ([, jogador]) => String(jogador?.nick || "").toLowerCase() === alvo,
  );
  return entrada ? { hash: entrada[0], ...entrada[1] } : null;
}

/** "!jogador Nick | Free Fire | Mobile | Itapuã | Bahia | Freestyle | 12/03" */
export function parseCadastroJogadorLinha(texto) {
  const partes = String(texto || "")
    .split("|")
    .map((parte) => parte.trim());
  if (partes.length < 2 || !partes[0]) return null;
  const [nick, jogo, plataforma, bairro, time, posicao, nascimento] = partes;
  return {
    nick,
    jogo: jogo || "",
    plataforma: plataforma || "",
    bairro: bairro || "",
    time: time || "",
    posicao: posicao || "",
    nascimento: nascimento || "",
  };
}

// ---------------------------------------------------------- cadastro guiado

const ETAPAS_CADASTRO = [
  { campo: "nick", pergunta: "🎮 *Cadastro FutGamer* (1/7)\nQual é o teu *nick*?" },
  { campo: "jogo", pergunta: "🕹️ (2/7) Qual é o teu *jogo principal*? (ex.: Free Fire, EA FC, Roblox)" },
  { campo: "plataforma", pergunta: "📱 (3/7) Tu joga onde? *Plataforma* (mobile, PC, PS5, Xbox...)" },
  { campo: "bairro", pergunta: "📍 (4/7) Qual é o teu *bairro* em Salvador?" },
  { campo: "time", pergunta: "⚽ (5/7) Qual é o teu *time* do coração?" },
  { campo: "posicao", pergunta: "🏃 (6/7) Na pelada/freestyle, qual é a tua *posição*? (ex.: goleiro, ala, freestyle)" },
  {
    campo: "nascimento",
    pergunta: "🎂 (7/7) Teu *aniversário* (dia/mês, ex.: 12/03) pra aparecer no Jornal FutGamer — ou manda *pular*.",
  },
];
const CADASTRO_TTL_MS = 15 * 60 * 1000;

function lerCadastrosPendentes(opts = {}) {
  const dados = lerJson("futgamer-cadastro.json", { pendentes: {} }, opts);
  return dados?.pendentes && typeof dados.pendentes === "object" ? dados.pendentes : {};
}

function salvarCadastrosPendentes(pendentes, opts = {}) {
  salvarJson("futgamer-cadastro.json", { pendentes }, opts);
}

export function iniciarCadastroJogador(idOuJid, origemJid, opts = {}) {
  const hash = hashJogador(idOuJid);
  if (!hash) return null;
  const pendentes = lerCadastrosPendentes(opts);
  pendentes[hash] = {
    etapa: 0,
    dados: {},
    origemJid: String(origemJid || ""),
    expiraEm: Date.now() + CADASTRO_TTL_MS,
  };
  salvarCadastrosPendentes(pendentes, opts);
  return `${ETAPAS_CADASTRO[0].pergunta}\n\n_Manda *cancelar* pra sair do cadastro._`;
}

export function temCadastroJogadorPendente(idOuJid, origemJid, opts = {}) {
  const hash = hashJogador(idOuJid);
  const pendente = lerCadastrosPendentes(opts)[hash];
  if (!pendente || pendente.expiraEm < Date.now()) return false;
  // Só continua na conversa onde começou (PV ou a sala FutGamer do comando).
  return !origemJid || pendente.origemJid === String(origemJid);
}

/** Avança o cadastro guiado; retorna { resposta, concluido, jogador }. */
export function avancarCadastroJogador(idOuJid, texto, opts = {}) {
  const hash = hashJogador(idOuJid);
  const pendentes = lerCadastrosPendentes(opts);
  const pendente = pendentes[hash];
  if (!pendente || pendente.expiraEm < Date.now()) {
    if (pendente) {
      delete pendentes[hash];
      salvarCadastrosPendentes(pendentes, opts);
    }
    return null;
  }

  const respostaTexto = String(texto || "").trim();
  if (/^cancelar$/i.test(respostaTexto)) {
    delete pendentes[hash];
    salvarCadastrosPendentes(pendentes, opts);
    return { resposta: "Cadastro FutGamer cancelado. Quando quiser, manda *!jogador* de novo. 🎮", concluido: false, jogador: null };
  }

  const etapa = ETAPAS_CADASTRO[pendente.etapa];
  if (!etapa) {
    delete pendentes[hash];
    salvarCadastrosPendentes(pendentes, opts);
    return null;
  }
  if (etapa.campo === "nascimento") {
    pendente.dados.nascimento = /^pular$/i.test(respostaTexto) ? "" : normalizarNascimento(respostaTexto);
    if (respostaTexto && !/^pular$/i.test(respostaTexto) && !pendente.dados.nascimento) {
      return { resposta: "Não entendi a data. Manda no formato *dia/mês* (ex.: 12/03) ou *pular*.", concluido: false, jogador: null };
    }
  } else {
    const valor = limparTexto(respostaTexto, etapa.campo === "nick" ? 30 : 40);
    if (!valor) return { resposta: "Manda um texto aí pra eu salvar. 🙂", concluido: false, jogador: null };
    pendente.dados[etapa.campo] = valor;
  }

  pendente.etapa += 1;
  pendente.expiraEm = Date.now() + CADASTRO_TTL_MS;
  if (pendente.etapa < ETAPAS_CADASTRO.length) {
    pendentes[hash] = pendente;
    salvarCadastrosPendentes(pendentes, opts);
    return { resposta: ETAPAS_CADASTRO[pendente.etapa].pergunta, concluido: false, jogador: null };
  }

  delete pendentes[hash];
  salvarCadastrosPendentes(pendentes, opts);
  const jogador = salvarJogadorFutGamer(idOuJid, pendente.dados, opts);
  return {
    resposta: `✅ *Cadastro FutGamer salvo, ${jogador?.nick || "jogador"}!*\n\n${formatarPerfilJogadorFutGamer(idOuJid, opts)}`,
    concluido: true,
    jogador,
  };
}

// ----------------------------------------------------------------- atividade

function lerAtividadeFutGamer(opts = {}) {
  const dados = lerJson("futgamer-atividade.json", { users: {} }, opts);
  return dados?.users && typeof dados.users === "object" ? dados.users : {};
}

function salvarAtividadeFutGamer(users, opts = {}) {
  salvarJson("futgamer-atividade.json", { users }, opts);
}

function registroPadrao(nome) {
  return {
    nome: limparTexto(nome, 40) || "Jogador",
    totalMensagens: 0,
    mensagensDia: 0,
    mensagensSemana: 0,
    diaAtual: "",
    semanaAtual: "",
    sequenciaDias: 0,
    ultimaMensagem: null,
    xp: 0,
    ultimoXpEm: 0,
    moedas: 0,
    ultimoDaily: "",
  };
}

function aplicarViradaDeDia(reg, agora) {
  const { diaKey, semanaKey } = chavesDataBRFutGamer(agora);
  if (reg.diaAtual !== diaKey) {
    const ontem = new Date(agora.getTime() - 86400000);
    const { diaKey: ontemKey } = chavesDataBRFutGamer(ontem);
    reg.sequenciaDias = reg.diaAtual === ontemKey ? (reg.sequenciaDias || 1) + 1 : 1;
    reg.diaAtual = diaKey;
    reg.mensagensDia = 0;
  }
  if (!reg.sequenciaDias) reg.sequenciaDias = 1;
  if (reg.semanaAtual !== semanaKey) {
    reg.semanaAtual = semanaKey;
    reg.mensagensSemana = 0;
  }
  return { diaKey, semanaKey };
}

export function resumoAtividadeFutGamer(reg, agora = new Date()) {
  if (!reg) {
    return { hoje: 0, semana: 0, total: 0, sequencia: 0, xp: 0, nivel: 1, moedas: 0 };
  }
  const { diaKey, semanaKey } = chavesDataBRFutGamer(agora);
  const xp = Number(reg.xp) || 0;
  return {
    hoje: reg.diaAtual === diaKey ? reg.mensagensDia || 0 : 0,
    semana: reg.semanaAtual === semanaKey ? reg.mensagensSemana || 0 : 0,
    total: reg.totalMensagens || 0,
    sequencia: reg.sequenciaDias || 0,
    ultimaMensagem: reg.ultimaMensagem || null,
    xp,
    nivel: nivelDe(xp).nivel,
    moedas: Number(reg.moedas) || 0,
  };
}

/**
 * Conta mensagem FutGamer (patente + XP com cooldown de 30s, igual ao Club).
 * Fora de JID FutGamer ou com a flag desligada: não conta nada (retorna null).
 */
export function registrarMensagemFutGamer({ remoteJid, participant, pushName } = {}, opts = {}) {
  if (!ehGrupoFutGamer(remoteJid, opts)) return null;
  if (!futGamerXpLigado(opts)) return null;
  const hash = hashJogador(participant);
  if (!hash) return null;

  const agora = opts.agora || new Date();
  const users = lerAtividadeFutGamer(opts);
  const reg = { ...registroPadrao(pushName), ...(users[hash] || {}) };
  aplicarViradaDeDia(reg, agora);
  reg.totalMensagens += 1;
  reg.mensagensDia += 1;
  reg.mensagensSemana += 1;
  reg.ultimaMensagem = agora.toISOString();
  if (pushName) reg.nome = limparTexto(pushName, 40) || reg.nome;

  let xpGanho = 0;
  let subiuNivel = false;
  if (agora.getTime() - (Number(reg.ultimoXpEm) || 0) >= 30000) {
    const nivelAntes = nivelDe(reg.xp || 0).nivel;
    reg.xp = (Number(reg.xp) || 0) + 1;
    reg.ultimoXpEm = agora.getTime();
    xpGanho = 1;
    subiuNivel = nivelDe(reg.xp).nivel > nivelAntes;
  }

  users[hash] = reg;
  salvarAtividadeFutGamer(users, opts);
  return {
    hash,
    xpGanho,
    subiuNivel,
    nivel: nivelDe(reg.xp).nivel,
    xp: reg.xp,
    total: reg.totalMensagens,
    patente: patenteFutGamer(reg.totalMensagens),
    nome: reg.nome,
  };
}

export function obterAtividadeJogadorFutGamer(idOuJid, opts = {}) {
  const hash = String(idOuJid || "").startsWith("fg-") ? String(idOuJid) : hashJogador(idOuJid);
  const reg = lerAtividadeFutGamer(opts)[hash];
  return { hash, nome: reg?.nome || "", ...resumoAtividadeFutGamer(reg, opts.agora || new Date()) };
}

/** Recompensa diária de moedas FutGamer (namespace próprio, igual ao Club). */
export function claimDailyFutGamer(idOuJid, pushName = "", opts = {}) {
  const hash = hashJogador(idOuJid);
  if (!hash) return null;
  const agora = opts.agora || new Date();
  const { diaKey } = chavesDataBRFutGamer(agora);
  const users = lerAtividadeFutGamer(opts);
  const reg = { ...registroPadrao(pushName), ...(users[hash] || {}) };
  if (reg.ultimoDaily === diaKey) {
    return { jaPegou: true, moedas: Number(reg.moedas) || 0, valor: 0 };
  }
  const valor = 50 + Math.floor(Math.random() * 101);
  reg.moedas = (Number(reg.moedas) || 0) + valor;
  reg.ultimoDaily = diaKey;
  if (pushName) reg.nome = limparTexto(pushName, 40) || reg.nome;
  users[hash] = reg;
  salvarAtividadeFutGamer(users, opts);
  return { jaPegou: false, moedas: reg.moedas, valor };
}

function nickDoHash(hash, jogadores, users) {
  return jogadores[hash]?.nick || users[hash]?.nome || "Jogador";
}

export function rankingFutGamer(periodo = "semana", opts = {}) {
  const campo = { hoje: "hoje", semana: "semana", geral: "total" }[periodo] || "semana";
  const users = lerAtividadeFutGamer(opts);
  const jogadores = lerJogadoresFutGamer(opts);
  const agora = opts.agora || new Date();
  return Object.entries(users)
    .map(([hash, reg]) => {
      const resumo = resumoAtividadeFutGamer(reg, agora);
      return {
        hash,
        nick: nickDoHash(hash, jogadores, users),
        mensagens: resumo[campo],
        hoje: resumo.hoje,
        semana: resumo.semana,
        total: resumo.total,
        xp: resumo.xp,
        nivel: resumo.nivel,
        moedas: resumo.moedas,
        sequencia: resumo.sequencia,
        patente: patenteFutGamer(resumo.total).nome,
      };
    })
    .filter((item) => item.mensagens > 0)
    .sort((a, b) => b.mensagens - a.mensagens || b.xp - a.xp)
    .slice(0, opts.limite || 10);
}

export function formatarRankingFutGamer(opts = {}) {
  const secoes = [
    ["hoje", "📅 *Hoje*"],
    ["semana", "🗓️ *Semana*"],
    ["geral", "🏆 *Geral*"],
  ];
  const linhas = ["🎮 *RANKING FUTGAMER*"];
  let temDado = false;
  for (const [periodo, titulo] of secoes) {
    const top = rankingFutGamer(periodo, { ...opts, limite: 5 });
    linhas.push("", titulo);
    if (!top.length) {
      linhas.push("_Ninguém pontuou ainda._");
      continue;
    }
    temDado = true;
    top.forEach((item, indice) => {
      linhas.push(
        `${indice + 1}. *${item.nick}* — ${item.mensagens} msg • ${item.patente} • nível ${item.nivel} (${item.xp} XP)`,
      );
    });
  }
  if (!temDado) linhas.push("", "_Conversa nas salas FutGamer pra entrar no ranking!_");
  return linhas.join("\n");
}

export function formatarPerfilJogadorFutGamer(idOuJid, opts = {}) {
  const jogador = obterJogadorFutGamer(idOuJid, opts);
  const atividade = obterAtividadeJogadorFutGamer(idOuJid, opts);
  const patente = patenteFutGamer(atividade.total);
  const nick = jogador?.nick || atividade.nome || "Jogador";
  const seloJornal =
    (jogador?.aparicoesJornal || 0) >= 5
      ? " 🌟 *Estrela do Jornal!*"
      : (jogador?.aparicoesJornal || 0) >= 3
        ? " ⭐ *Famoso(a) da FutGamer!*"
        : "";

  const linhas = [
    `🎮 *PERFIL DO JOGADOR — FUTGAMER*`,
    ``,
    `🏷️ *Nick:* ${nick}`,
    `🏆 *Patente:* ${patente.rotulo}`,
    `⭐ *Nível:* ${atividade.nivel} (${atividade.xp} XP)`,
    `🪙 *Moedas FutGamer:* ${atividade.moedas}`,
  ];
  if (jogador) {
    if (jogador.jogo) linhas.push(`🕹️ *Jogo principal:* ${jogador.jogo}`);
    if (jogador.plataforma) linhas.push(`📱 *Plataforma:* ${jogador.plataforma}`);
    if (jogador.bairro) linhas.push(`📍 *Bairro:* ${jogador.bairro}`);
    if (jogador.time) linhas.push(`⚽ *Time:* ${jogador.time}`);
    if (jogador.posicao) linhas.push(`🏃 *Posição:* ${jogador.posicao}`);
    if (jogador.nascimento) linhas.push(`🎂 *Aniversário:* ${jogador.nascimento}`);
  } else {
    linhas.push(``, `_Sem cadastro ainda. Manda *!jogador* pra criar o teu perfil!_`);
  }
  linhas.push(
    ``,
    `📊 *Nas salas FutGamer:*`,
    `• Hoje: *${atividade.hoje}* msg(s)`,
    `• Semana: *${atividade.semana}* msg(s)`,
    `• Total: *${atividade.total}* msg(s)`,
  );
  if (atividade.sequencia >= 2) linhas.push(`🔥 *Sequência:* ${atividade.sequencia} dias seguidos falando`);
  if (patente.proxima) {
    linhas.push(`⬆️ *Próxima patente:* faltam *${patente.proxima.faltam}* msg(s) para ${patente.proxima.emoji} ${patente.proxima.nome}`);
  }
  if ((jogador?.aparicoesJornal || 0) > 0) {
    linhas.push(`🗞️ *No Jornal FutGamer:* apareceu *${jogador.aparicoesJornal}* vez(es)${seloJornal}`);
  }
  return linhas.join("\n");
}

// -------------------------------------------------------------------- jornal

function lerEstadoJornalFutGamer(opts = {}) {
  const dados = lerJson("futgamer-jornal-state.json", { edicoes: [], claims: {} }, opts);
  return {
    edicoes: Array.isArray(dados?.edicoes) ? dados.edicoes : [],
    claims: dados?.claims && typeof dados.claims === "object" ? dados.claims : {},
  };
}

function salvarEstadoJornalFutGamer(estado, opts = {}) {
  salvarJson("futgamer-jornal-state.json", estado, opts);
}

function aniversariantesFutGamer(opts = {}) {
  const agora = opts.agora || new Date();
  const jogadores = lerJogadoresFutGamer(opts);
  const proximos = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const data = new Date(agora.getTime() + offset * 86400000);
    const { dia, mes } = chavesDataBRFutGamer(data);
    const chave = `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
    for (const [hash, jogador] of Object.entries(jogadores)) {
      if (jogador?.nascimento === chave && jogador?.nick) {
        proximos.push({ hash, nick: jogador.nick, data: chave });
      }
    }
  }
  return proximos;
}

/**
 * Gera a edição do Jornal FutGamer só com dado real (top da semana,
 * aniversariantes cadastrados). Sem dado real, retorna null — nunca inventa
 * vencedor de X1 nem manchete. Com persistir=true, grava a edição e conta
 * as aparições uma única vez por data (idempotente).
 */
export function gerarEdicaoJornalFutGamer(opts = {}) {
  const agora = opts.agora || new Date();
  const { diaKey } = chavesDataBRFutGamer(agora);
  const estado = lerEstadoJornalFutGamer(opts);
  const existente = estado.edicoes.find((edicao) => edicao.data === diaKey);
  if (existente && opts.persistir) return { edicao: existente, nova: false };

  const topSemana = rankingFutGamer("semana", { ...opts, limite: 5 }).map((item) => ({
    hash: item.hash,
    nick: item.nick,
    mensagens: item.mensagens,
    patente: item.patente,
    xp: item.xp,
  }));
  const aniversariantes = aniversariantesFutGamer(opts);
  if (!topSemana.length && !aniversariantes.length) return null;

  const manchetes = [];
  if (topSemana[0]) {
    manchetes.push(
      `🏆 ${topSemana[0].nick} lidera a semana na FutGamer com ${topSemana[0].mensagens} mensagens!`,
    );
  }
  if (topSemana[1]) {
    manchetes.push(`⚔️ ${topSemana[1].nick} vem logo atrás, com ${topSemana[1].mensagens} mensagens.`);
  }
  for (const aniversariante of aniversariantes) {
    manchetes.push(`🎂 Aniversário de ${aniversariante.nick} no dia ${aniversariante.data}!`);
  }

  const edicao = {
    data: diaKey,
    titulo: `🗞️ Jornal FutGamer — ${diaKey.split("-").reverse().join("/")}`,
    manchetes,
    topSemana: topSemana.map(({ hash, ...resto }) => resto),
    aniversariantes: aniversariantes.map(({ hash, ...resto }) => resto),
  };

  if (opts.persistir) {
    const jogadores = lerJogadoresFutGamer(opts);
    const citados = new Set([
      ...topSemana.map((item) => item.hash),
      ...aniversariantes.map((item) => item.hash),
    ]);
    let mudou = false;
    for (const hash of citados) {
      if (jogadores[hash]) {
        jogadores[hash].aparicoesJornal = (Number(jogadores[hash].aparicoesJornal) || 0) + 1;
        mudou = true;
      }
    }
    if (mudou) salvarJogadoresFutGamer(jogadores, opts);
    estado.edicoes = [edicao, ...estado.edicoes.filter((item) => item.data !== diaKey)].slice(0, 52);
    salvarEstadoJornalFutGamer(estado, opts);
    exportarSiteFutGamer(opts);
  }
  return { edicao, nova: true };
}

export function formatarEdicaoJornalFutGamer(edicao) {
  if (!edicao) return "";
  const linhas = [`*${edicao.titulo}*`, ""];
  for (const manchete of edicao.manchetes || []) linhas.push(manchete);
  if (edicao.topSemana?.length) {
    linhas.push("", "🏆 *Top da semana*");
    edicao.topSemana.forEach((item, indice) => {
      linhas.push(`${indice + 1}. *${item.nick}* — ${item.mensagens} msg • ${item.patente}`);
    });
  }
  if (edicao.aniversariantes?.length) {
    linhas.push("", "🎂 *Aniversariantes da semana*");
    for (const item of edicao.aniversariantes) linhas.push(`• *${item.nick}* — ${item.data}`);
  }
  linhas.push("", "_Jornal FutGamer — só dado real das salas, sem inventar resultado._ 🎮⚽");
  return linhas.join("\n");
}

export function ultimaEdicaoJornalFutGamer(opts = {}) {
  return lerEstadoJornalFutGamer(opts).edicoes[0] || null;
}

/**
 * Envia a edição pras salas FutGamer com claim-before-send por slot+destino:
 * reivindica no disco ANTES de enviar; restart nunca duplica (no máximo,
 * perde o slot — preferível a duplicar em comunidade).
 */
export async function enviarJornalFutGamer(socket, opts = {}) {
  if (!futGamerJornalLigado(opts)) return { enviado: false, motivo: "desligado" };
  const grupos = listarGruposFutGamer(opts);
  if (!grupos.length) return { enviado: false, motivo: "sem-grupos" };

  const resultado = gerarEdicaoJornalFutGamer({ ...opts, persistir: true });
  if (!resultado?.edicao) return { enviado: false, motivo: "sem-dados" };
  const texto = formatarEdicaoJornalFutGamer(resultado.edicao);

  const estado = lerEstadoJornalFutGamer(opts);
  const destinos = [];
  for (const jid of grupos) {
    const key = `jornal:${resultado.edicao.data}:${jid}`;
    if (estado.claims[key]) continue;
    estado.claims[key] = { claimedAt: new Date().toISOString(), sentAt: null };
    destinos.push({ jid, key });
  }
  if (!destinos.length) return { enviado: false, motivo: "ja-reivindicado" };
  salvarEstadoJornalFutGamer(estado, opts);

  let enviados = 0;
  for (const { jid, key } of destinos) {
    try {
      const sent = await socket.sendMessage(jid, { text: texto });
      estado.claims[key].sentAt = new Date().toISOString();
      estado.claims[key].messageId = sent?.key?.id || null;
      enviados += 1;
      infoLog(`[JornalFutGamer] enviado slot=${key}`);
    } catch (error) {
      warningLog(`[JornalFutGamer] falha no slot=${key}: ${error.message} (não será reenviado automaticamente)`);
    }
  }
  salvarEstadoJornalFutGamer(estado, opts);
  return { enviado: enviados > 0, destinos: enviados };
}

// Domingo 19h (America/Sao_Paulo): resumo da semana. Desligado sem env/flag.
export function iniciarJornalFutGamer(socket, opts = {}) {
  if (!futGamerJornalLigado(opts)) {
    infoLog("[JornalFutGamer] desligado: FUTGAMER_JORNAL_ENABLED não ligado (aguardando salas FutGamer)");
    return null;
  }
  if (!listarGruposFutGamer(opts).length) {
    infoLog("[JornalFutGamer] ligado, mas sem JID em futgamer-groups.json; nada será enviado");
  } else {
    infoLog("[JornalFutGamer] ativo: domingo 19h (America/Sao_Paulo), claim-before-send por destino");
  }
  const tick = async () => {
    const agora = agoraBR(opts.agora || new Date());
    if (agora.getDay() !== 0 || agora.getHours() !== 19) return;
    await enviarJornalFutGamer(socket, opts);
  };
  return setInterval(() => tick().catch(() => {}), 5 * 60 * 1000);
}

// -------------------------------------------------------------- sync pro site

export function montarPayloadSiteFutGamer(opts = {}) {
  const jogadores = lerJogadoresFutGamer(opts);
  const users = lerAtividadeFutGamer(opts);
  const agora = opts.agora || new Date();
  const hashes = new Set([...Object.keys(jogadores), ...Object.keys(users)]);

  const listaJogadores = [...hashes]
    .map((hash) => {
      const jogador = jogadores[hash] || {};
      const resumo = resumoAtividadeFutGamer(users[hash], agora);
      return {
        nick: jogador.nick || users[hash]?.nome || "Jogador",
        patente: patenteFutGamer(resumo.total).nome,
        xp: resumo.xp,
        nivel: resumo.nivel,
        moedas: resumo.moedas,
        sequencia: resumo.sequencia,
        jogo: jogador.jogo || "",
        plataforma: jogador.plataforma || "",
        bairro: jogador.bairro || "",
        time: jogador.time || "",
        posicao: jogador.posicao || "",
        aparicoesJornal: Number(jogador.aparicoesJornal) || 0,
      };
    })
    .sort((a, b) => b.xp - a.xp);

  const rankingSemana = rankingFutGamer("semana", { ...opts, limite: 10 }).map((item) => ({
    nick: item.nick,
    mensagens: item.mensagens,
    xp: item.xp,
    nivel: item.nivel,
    patente: item.patente,
  }));

  const jornal = {
    edicoes: lerEstadoJornalFutGamer(opts).edicoes.map((edicao) => ({
      data: edicao.data,
      titulo: edicao.titulo,
      manchetes: edicao.manchetes || [],
      topSemana: edicao.topSemana || [],
      aniversariantes: edicao.aniversariantes || [],
    })),
  };

  return {
    updatedAt: agora.toISOString(),
    jogadores: listaJogadores,
    rankingSemana,
    jornal,
  };
}

export function exportarSiteFutGamer(opts = {}) {
  const payload = montarPayloadSiteFutGamer(opts);
  salvarJson("futgamer-site.json", payload, opts);
  return payload;
}

let ultimoHashSync = "";

/** POST opcional: só com FUTGAMER_SYNC_URL + FUTGAMER_SYNC_TOKEN no env. */
export async function sincronizarSiteFutGamer(opts = {}) {
  const env = opts.env || process.env;
  const payload = exportarSiteFutGamer(opts);
  const url = String(env.FUTGAMER_SYNC_URL || "").trim();
  const token = String(env.FUTGAMER_SYNC_TOKEN || "").trim();
  if (!url || !token) return { enviado: false, motivo: "sem-env", payload };

  const hash = createHash("sha256")
    .update(JSON.stringify({ ...payload, updatedAt: "" }))
    .digest("hex");
  if (!opts.forcar && hash === ultimoHashSync) {
    return { enviado: false, motivo: "sem-mudanca", payload };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      warningLog(`[FutGamerSync] POST falhou: HTTP ${res.status}`);
      return { enviado: false, motivo: `http-${res.status}`, payload };
    }
    ultimoHashSync = hash;
    infoLog("[FutGamerSync] payload enviado pro site");
    return { enviado: true, payload };
  } catch (error) {
    warningLog(`[FutGamerSync] POST falhou: ${error.message}`);
    return { enviado: false, motivo: error.message, payload };
  }
}

/** Export local periódico (sem env de sync, nada sai da VPS). */
export function iniciarFutGamerSync(opts = {}) {
  const config = lerConfigFutGamer(opts);
  infoLog(
    `[FutGamer] grupos configurados: ${config.grupos.length} | XP ${futGamerXpLigado(opts) ? "ligado" : "desligado"} | jornal ${futGamerJornalLigado(opts) ? "ligado" : "desligado"}`,
  );
  exportarSiteFutGamer(opts);
  const timer = setInterval(() => {
    sincronizarSiteFutGamer(opts).catch(() => {});
  }, 15 * 60 * 1000);
  timer.unref?.();
  return timer;
}
