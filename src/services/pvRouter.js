// Roteador de PV: um único número de bot atende Club Casalzaum + FutGamer.
// O PV precisa saber de qual comunidade a pessoa é, sem misturar os fluxos
// e sem expor o Club pra quem veio da FutGamer.
//
// Regras (aprovadas pelo Davi em 16/12/2026):
// - contexto salvo por contato (persistente, sobrevive restart);
// - comando direto entrega a intenção (!jogador = FutGamer, ficha = Club);
// - quem já está em grupo conhecido responde naquele contexto;
// - desconhecido recebe pergunta neutra, sem detalhar conteúdo do Club;
// - !comunidade troca de contexto a qualquer momento.
// A chave do contato é hash (sha256 truncado), sem guardar telefone/LID.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ehGrupoClub, listarGruposFutGamer } from "./futgamer.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATABASE_DIR = path.resolve(__dirname, "../../database");
const ARQUIVO = "pv-contexto.json";
export const PERGUNTA_VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;

export const COMUNIDADES = Object.freeze({ FUTGAMER: "futgamer", CLUB: "club" });

// Comandos que só fazem sentido na FutGamer: digitou, é FutGamer.
const COMANDOS_FUTGAMER = new Set([
  "jogador",
  "meujogador",
  "perfiljogador",
  "cadastrojogador",
  "jornalfutgamer",
  "menugamer",
  "menufutebol",
]);

// Comandos de ficha/triagem do Club: digitou, é Club.
const COMANDOS_CLUB = new Set([
  "setperfil",
  "ficha",
  "triagem",
  "menuclube",
  "casalzaum",
  "comofunciona",
  "guia",
  "aniversario",
]);

function databaseDir(opts = {}) {
  return opts.dir || process.env.PV_ROUTER_DATABASE_DIR || DEFAULT_DATABASE_DIR;
}

function arquivo(opts = {}) {
  return path.join(databaseDir(opts), ARQUIVO);
}

function lerStore(opts = {}) {
  try {
    const parsed = JSON.parse(fs.readFileSync(arquivo(opts), "utf-8") || "null");
    return {
      contatos: parsed?.contatos && typeof parsed.contatos === "object" ? parsed.contatos : {},
      pendentes: parsed?.pendentes && typeof parsed.pendentes === "object" ? parsed.pendentes : {},
    };
  } catch {
    return { contatos: {}, pendentes: {} };
  }
}

function salvarStore(store, opts = {}) {
  const destino = arquivo(opts);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  const tmp = `${destino}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf-8");
  fs.renameSync(tmp, destino);
}

/** Chave pública do contato: hash curto, sem expor telefone/LID. */
export function chaveContatoPv(idOuJid) {
  const digits = String(idOuJid || "").replace(/\D/g, "");
  if (!digits) return "";
  return `pv-${createHash("sha256").update(digits).digest("hex").slice(0, 16)}`;
}

function chaves(ids) {
  return [...new Set((Array.isArray(ids) ? ids : [ids]).map(chaveContatoPv).filter(Boolean))];
}

export function obterContextoPv(ids, opts = {}) {
  const store = lerStore(opts);
  for (const chave of chaves(ids)) {
    const reg = store.contatos[chave];
    if (reg?.comunidade === COMUNIDADES.FUTGAMER || reg?.comunidade === COMUNIDADES.CLUB) {
      return reg.comunidade;
    }
  }
  return null;
}

export function salvarContextoPv(ids, comunidade, origem = "", opts = {}) {
  if (comunidade !== COMUNIDADES.FUTGAMER && comunidade !== COMUNIDADES.CLUB) return null;
  const lista = chaves(ids);
  if (!lista.length) return null;
  const store = lerStore(opts);
  for (const chave of lista) {
    store.contatos[chave] = { comunidade, origem, atualizadoEm: Date.now() };
    delete store.pendentes[chave];
  }
  salvarStore(store, opts);
  return comunidade;
}

export function marcarPerguntaPendentePv(ids, opts = {}) {
  const lista = chaves(ids);
  if (!lista.length) return;
  const store = lerStore(opts);
  for (const chave of lista) store.pendentes[chave] = { perguntadoEm: Date.now() };
  salvarStore(store, opts);
}

export function temPerguntaPendentePv(ids, opts = {}) {
  const agora = opts.agora || Date.now();
  const store = lerStore(opts);
  return chaves(ids).some((chave) => {
    const pendente = store.pendentes[chave];
    return pendente && agora - Number(pendente.perguntadoEm || 0) < PERGUNTA_VALIDADE_MS;
  });
}

function normalizar(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Intenção entregue por comando com prefixo (!, / ou =). Null = neutro. */
export function intencaoComandoPv(texto) {
  const match = normalizar(texto).match(/^[!/=]\s*([a-z0-9-]+)/);
  if (!match) return null;
  const comando = match[1];
  if (COMANDOS_FUTGAMER.has(comando)) return COMUNIDADES.FUTGAMER;
  if (COMANDOS_CLUB.has(comando)) return COMUNIDADES.CLUB;
  return null;
}

/**
 * Resposta à pergunta neutra (ou pedido direto de entrada citando a
 * comunidade). Só aceita escolha clara; "sim"/"ok" não decide nada.
 */
export function interpretarEscolhaComunidade(texto) {
  const t = normalizar(texto).replace(/^[!/=]\s*/, "");
  if (!t) return null;
  if (/^(1|futgamer|fut gamer|gamer|futebol|games?|jogos?)\b/.test(t)) {
    return COMUNIDADES.FUTGAMER;
  }
  if (/^(2|club|clube|casalzaum)\b/.test(t)) return COMUNIDADES.CLUB;
  if (/\b(futgamer|comunidade gamer|grupo.*(futebol|game|jogo)|pelada|x1)\b/.test(t)) {
    return COMUNIDADES.FUTGAMER;
  }
  if (/\b(club casalzaum|casalzaum|entrar no club|triagem)\b/.test(t)) {
    return COMUNIDADES.CLUB;
  }
  return null;
}

export function ehComandoComunidade(texto) {
  return /^[!/=]\s*comunidade\b/i.test(String(texto || "").trim());
}

export function mensagemPerguntaComunidade() {
  return (
    "Oi! 👋 Tu queres entrar em qual comunidade?\n\n" +
    "🎮 *1 — FutGamer* (futebol, games e resenha)\n" +
    "🥂 *2 — Club Casalzaum*\n\n" +
    "Responde *1* ou *2* que eu te encaminho certinho. " +
    "Pra trocar depois, é só mandar *!comunidade*."
  );
}

export function mensagemBoasVindasFutGamer() {
  return (
    "🎮⚽ *Bem-vindo(a) à FutGamer!*\n\n" +
    "Comunidade de futebol, games e resenha de Salvador. " +
    "Os 8 grupos vivos (Avisos, Resenha Geral, Games & X1, Futebol & Peladas SSA, " +
    "Hardware/Setup & Achadinhos, Criadores & Inscritos, Tech & Devs e Desenvolvimento Pessoal) " +
    "tão em *davirian.live* — entra por lá no grupo que combina contigo.\n\n" +
    "Aqui no PV eu cuido do teu *perfil do jogador*, patente e XP. " +
    "Pra trocar de comunidade depois, manda *!comunidade*."
  );
}

export function mensagemMenuFutGamerPv() {
  return (
    "🎮 *FutGamer aqui!* O que tu precisas?\n\n" +
    "• *!jogador* — criar/editar teu perfil do jogador\n" +
    "• *!perfil* — tua ficha, patente e XP\n" +
    "• *!rank* — ranking hoje/semana/geral\n" +
    "• *!menugamer* / *!menufutebol* — comandos das salas\n" +
    "• Grupos da comunidade: *davirian.live*\n\n" +
    "Pra trocar de comunidade, manda *!comunidade*."
  );
}

export function mensagemOrientacaoClub() {
  return (
    "🥂 *Club Casalzaum aqui!*\n\n" +
    "Pra entrar, me manda tua ficha de triagem por aqui mesmo " +
    "(nome/identificação, perfil, cidade/estado e regra do PV) " +
    "que eu já processo e te passo os próximos passos. 😊\n\n" +
    "Pra trocar de comunidade depois, manda *!comunidade*."
  );
}

/** Lista de JIDs de grupos do Club conhecidos (mesmas fontes do ehGrupoClub). */
export function listarGruposClub(opts = {}) {
  const env = opts.env || process.env;
  const jids = new Set(
    `${env.CLUB_GROUP_JIDS || ""},${env.DAILY_DIGEST_JIDS || ""}`
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.endsWith("@g.us")),
  );
  const ler = (nome, fallback) => {
    try {
      return JSON.parse(fs.readFileSync(path.join(databaseDir(opts), nome), "utf-8") || "null") ?? fallback;
    } catch {
      return fallback;
    }
  };
  const clubConfig = ler("club-groups.json", { grupos: [] });
  const clubGrupos = Array.isArray(clubConfig?.grupos) ? clubConfig.grupos : clubConfig;
  if (Array.isArray(clubGrupos)) {
    for (const jid of clubGrupos) if (String(jid).endsWith("@g.us")) jids.add(String(jid));
  }
  const contatos = ler("contatos-grupos.json", []);
  if (Array.isArray(contatos)) {
    for (const c of contatos) {
      if (String(c?.grupoId || "").endsWith("@g.us") && ehGrupoClub(c.grupoId, opts)) {
        jids.add(String(c.grupoId));
      }
    }
  }
  return [...jids];
}

const cacheMembros = new Map(); // jid -> { em, participantes:Set<digits> }
const CACHE_MEMBROS_MS = 10 * 60 * 1000;

async function participantesDoGrupo(socket, jid, opts = {}) {
  const agora = opts.agora || Date.now();
  const cache = opts.semCache ? null : cacheMembros.get(jid);
  if (cache && agora - cache.em < CACHE_MEMBROS_MS) return cache.participantes;
  try {
    const meta = await socket.groupMetadata(jid);
    const participantes = new Set(
      (meta?.participants || [])
        .flatMap((p) => [p?.id, p?.lid, p?.phoneNumber])
        .map((id) => String(id || "").replace(/\D/g, ""))
        .filter(Boolean),
    );
    if (!opts.semCache) cacheMembros.set(jid, { em: agora, participantes });
    return participantes;
  } catch {
    return null;
  }
}

/**
 * Em qual(is) comunidade(s) a pessoa já está, pelos grupos conhecidos.
 * Sem JID FutGamer configurado (bot ainda fora das salas), FutGamer
 * simplesmente não detecta — a escolha salva/comando cobre esse caso.
 * Retorna "futgamer" | "club" | "ambas" | null.
 */
export async function detectarComunidadePorGrupos(socket, ids, opts = {}) {
  if (!socket?.groupMetadata) return null;
  const digitos = new Set(
    (Array.isArray(ids) ? ids : [ids])
      .map((id) => String(id || "").replace(/\D/g, ""))
      .filter(Boolean),
  );
  if (!digitos.size) return null;

  const gruposFut = opts.gruposFutGamer || listarGruposFutGamer(opts);
  const gruposClub = opts.gruposClub || listarGruposClub(opts);
  const estaEm = async (jids) => {
    for (const jid of jids) {
      const participantes = await participantesDoGrupo(socket, jid, opts);
      if (participantes && [...digitos].some((d) => participantes.has(d))) return true;
    }
    return false;
  };

  const [naFut, noClub] = await Promise.all([estaEm(gruposFut), estaEm(gruposClub)]);
  if (naFut && noClub) return "ambas";
  if (naFut) return COMUNIDADES.FUTGAMER;
  if (noClub) return COMUNIDADES.CLUB;
  return null;
}
