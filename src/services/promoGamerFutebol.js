// Giro Gamer/Fut: automação das salas FutGamer (promoções gamer + jogos do dia).
// DESLIGADA até PROMO_GAMER_FUTEBOL_JIDS (lista separada por vírgula) ou a
// antiga PROMO_GAMER_FUTEBOL_JID estar configurada no .env.
// Sem JID: não envia nada pra ninguém. Com JIDs: posta 10h (gamer) e 18h
// (futebol) em cada destino, reivindicando slot+destino ANTES de enviar
// (claim-before-send: restart nunca duplica; no máximo perde o slot).
// Links sempre diretos (Epic/CheapShark/Bola na Rede), sem Google News.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getEpicFreeGames, getCheapSharkDeals, getUsdBrl, formatBrl, formatDateTimePt } from "../utils/gamerDeals.js";
import { getJogosDoDia, formatEvent, hojeBR } from "../utils/futebol.js";
import { infoLog, warningLog } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.resolve(__dirname, "../../database/promo-gamer-futebol-state.json");
const SLOTS = [
  { id: "gamer", hour: 10 },
  { id: "futebol", hour: 18 },
];

function lerState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf-8"));
  } catch {
    return { claims: {} };
  }
}

function salvarState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function agoraBR() {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
}

export async function montarMensagemGamer() {
  const [epic, deals, usd] = await Promise.all([
    getEpicFreeGames().catch(() => ({ current: [], upcoming: [] })),
    getCheapSharkDeals("").catch(() => []),
    getUsdBrl().catch(() => null),
  ]);
  const lines = ["🎮 *PROMOÇÕES GAMER DO DIA*", ""];
  if (epic.current.length) {
    lines.push("*Grátis na Epic:*");
    for (const g of epic.current) {
      lines.push(`🎁 ${g.title} (até ${formatDateTimePt(g.end)})\n${g.url}`);
    }
    lines.push("");
  }
  if (deals.length) {
    lines.push("*Top promoções PC:*");
    for (const d of deals.slice(0, 5)) {
      const brl = usd ? ` (~${formatBrl(d.salePrice * usd)})` : "";
      lines.push(`• ${d.title} — US$ ${d.salePrice.toFixed(2)}${brl} (-${Math.round(d.savings)}%) na ${d.store}\n${d.url}`);
    }
  }
  return lines.join("\n").trim();
}

export async function montarMensagemFutebol() {
  const grupos = await getJogosDoDia().catch(() => []);
  const bolaNaRede = process.env.BOLA_NA_REDE_URL || "https://bola-na-rede-psi.vercel.app";
  const lines = ["⚽ *JOGOS DE HOJE*", ""];
  if (!grupos.length) {
    lines.push("Sem jogos hoje nas principais ligas.");
  } else {
    for (const { liga, events } of grupos) {
      lines.push(`*${liga.nome}*`);
      lines.push(...events.slice(0, 8).map(formatEvent));
      lines.push("");
    }
  }
  lines.push(`🏆 Monte seu time e desafie a galera no Bola na Rede: ${bolaNaRede}`);
  return lines.join("\n").trim();
}

/** Lista de destinos: PROMO_GAMER_FUTEBOL_JIDS (nova) + PROMO_GAMER_FUTEBOL_JID (legada). */
export function parseJidsPromo(env = process.env) {
  const brutos = `${env.PROMO_GAMER_FUTEBOL_JIDS || ""},${env.PROMO_GAMER_FUTEBOL_JID || ""}`
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.endsWith("@g.us"));
  return [...new Set(brutos)];
}

export async function tickPromoGamerFutebol(socket, env = process.env) {
  const jids = parseJidsPromo(env);
  if (!jids.length) return { enviados: 0, motivo: "sem-jids" };
  const agora = agoraBR();
  const slot = SLOTS.find((s) => agora.getHours() === s.hour);
  if (!slot) return { enviados: 0, motivo: "fora-do-horario" };

  const state = lerState();
  state.claims = state.claims || {};
  const destinos = [];
  for (const jid of jids) {
    const key = `${slot.id}:${hojeBR()}:${jid}`;
    if (state.claims[key]) continue;
    state.claims[key] = { claimedAt: new Date().toISOString(), sentAt: null };
    destinos.push({ jid, key });
  }
  if (!destinos.length) return { enviados: 0, motivo: "ja-reivindicado" };
  // Claim de TODOS os destinos gravado antes de qualquer envio.
  salvarState(state);

  let text;
  try {
    text = slot.id === "gamer" ? await montarMensagemGamer() : await montarMensagemFutebol();
  } catch (error) {
    warningLog(`[PromoGamerFutebol] falha ao montar mensagem do slot ${slot.id}: ${error.message} (slots reivindicados, não será reenviado automaticamente)`);
    return { enviados: 0, motivo: "falha-montagem" };
  }

  let enviados = 0;
  for (const { jid, key } of destinos) {
    try {
      const sent = await socket.sendMessage(jid, { text });
      state.claims[key].sentAt = new Date().toISOString();
      state.claims[key].messageId = sent?.key?.id || null;
      enviados += 1;
      infoLog(`[PromoGamerFutebol] enviado slot=${key}`);
    } catch (error) {
      warningLog(`[PromoGamerFutebol] falha no slot=${key}: ${error.message} (não será reenviado automaticamente)`);
    }
  }
  salvarState(state);
  return { enviados };
}

export function iniciarPromoGamerFutebol(socket) {
  const jids = parseJidsPromo();
  if (!jids.length) {
    infoLog("[PromoGamerFutebol] desligado: PROMO_GAMER_FUTEBOL_JIDS não configurado (aguardando salas FutGamer do Davi)");
    return;
  }
  infoLog(`[PromoGamerFutebol] ativo: gamer 10h, futebol 18h (America/Sao_Paulo) em ${jids.length} destino(s)`);
  setInterval(() => tickPromoGamerFutebol(socket).catch(() => {}), 5 * 60 * 1000);
}
