import { OWNER_LID } from "../config.js";
import { isActiveAntiSpamGroup, muteMember } from "../utils/database.js";
import { errorLog, infoLog } from "../utils/logger.js";
import { ehGrupoFutGamer } from "./futgamer.js";

const WINDOW_MS = 7000; // 7 segundos
const MAX_MSGS_IN_WINDOW = 6; // >= 6 msgs em 7s = flood
const STRIKE_RESET_MS = 10 * 60 * 1000; // 10 minutos
const ADMIN_CACHE_TTL_MS = 60 * 1000; // 1 minuto

const floodTracker = new Map(); // `${groupJid}:${memberId}` -> number[]
const strikeTracker = new Map(); // `${groupJid}:${memberId}` -> { count, lastAt }
const groupAdminsCache = new Map(); // groupJid -> { admins: Set<string>, fetchedAt }

function normalizeId(jid) {
  return String(jid || "").replace(/:[0-9][0-9]|:[0-9]/g, "");
}

async function isGroupAdmin(socket, groupJid, memberId) {
  const now = Date.now();
  const cached = groupAdminsCache.get(groupJid);
  if (cached && now - cached.fetchedAt < ADMIN_CACHE_TTL_MS) {
    return cached.admins.has(memberId);
  }

  try {
    const meta = await socket.groupMetadata(groupJid);
    const admins = new Set();
    for (const p of meta?.participants || []) {
      if (p.admin === "admin" || p.admin === "superadmin") {
        if (p.id) admins.add(normalizeId(p.id));
        if (p.lid) admins.add(normalizeId(p.lid));
      }
    }
    groupAdminsCache.set(groupJid, { admins, fetchedAt: now });
    return admins.has(memberId);
  } catch (_) {
    return false;
  }
}

export async function verificarFloodGrupo(socket, webMessage) {
  const groupJid = webMessage?.key?.remoteJid;
  if (!groupJid?.endsWith("@g.us") || webMessage?.key?.fromMe) {
    return false;
  }

  if (!webMessage?.message || webMessage.message.protocolMessage) {
    return false;
  }

  if (!isActiveAntiSpamGroup(groupJid) && !ehGrupoFutGamer(groupJid)) {
    return false;
  }

  const rawParticipant = webMessage?.key?.participant;
  const memberId = normalizeId(rawParticipant);
  if (!memberId || memberId === normalizeId(OWNER_LID)) {
    return false;
  }

  const key = `${groupJid}:${memberId}`;
  const now = Date.now();

  const timestamps = (floodTracker.get(key) || []).filter(
    (ts) => now - ts <= WINDOW_MS,
  );
  timestamps.push(now);
  floodTracker.set(key, timestamps);

  if (timestamps.length < MAX_MSGS_IN_WINDOW) {
    return false;
  }

  // Zera a janela para evitar disparar várias vezes no mesmo pico
  floodTracker.set(key, []);

  // Não pune admins do grupo
  if (await isGroupAdmin(socket, groupJid, memberId)) {
    return false;
  }

  const prevStrike = strikeTracker.get(key);
  const strikeCount =
    prevStrike && now - prevStrike.lastAt <= STRIKE_RESET_MS
      ? prevStrike.count + 1
      : 1;
  strikeTracker.set(key, { count: strikeCount, lastAt: now });

  const mentionTag = `@${memberId.split("@")[0]}`;

  try {
    if (strikeCount === 1) {
      await socket.sendMessage(groupJid, {
        text: `⚠️ ${mentionTag}, segura o flood! Evite mandar várias mensagens seguidas. Na próxima você será silenciado automaticamente.`,
        mentions: [rawParticipant],
      });
      infoLog(`[AntiSpam] Aviso de flood enviado para ${memberId} em ${groupJid}.`);
    } else {
      muteMember(groupJid, memberId);
      strikeTracker.delete(key);
      await socket.sendMessage(groupJid, {
        text: `🔇 ${mentionTag} foi silenciado automaticamente por reincidência de flood/spam.`,
        mentions: [rawParticipant],
      });
      infoLog(`[AntiSpam] Membro ${memberId} silenciado por flood em ${groupJid}.`);
    }
    return true;
  } catch (err) {
    errorLog(`[AntiSpam] Erro ao aplicar ação em ${groupJid}: ${err?.message || err}`);
    return false;
  }
}
