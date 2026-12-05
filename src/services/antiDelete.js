import { OWNER_LID } from "../config.js";
import { isActiveAntiDeleteGroup } from "../utils/database.js";
import { errorLog } from "../utils/logger.js";

const MAX_CACHE_ITEMS = 1000;
const TTL_MS = 2 * 60 * 60 * 1000; // 2 horas

const messageCache = new Map();

function unwrapMessage(message) {
  let current = message;
  for (let i = 0; i < 4; i++) {
    if (!current || typeof current !== "object") break;
    if (current.ephemeralMessage?.message) {
      current = current.ephemeralMessage.message;
      continue;
    }
    if (current.documentWithCaptionMessage?.message) {
      current = current.documentWithCaptionMessage.message;
      continue;
    }
    break;
  }
  return current;
}

function isViewOnceMessage(message) {
  if (!message || typeof message !== "object") return false;
  return Boolean(
    message.viewOnceMessage ||
      message.viewOnceMessageV2 ||
      message.viewOnceMessageV2Extension ||
      message.imageMessage?.viewOnce ||
      message.videoMessage?.viewOnce ||
      message.audioMessage?.viewOnce,
  );
}

function extractSummary(rawMessage) {
  const msg = unwrapMessage(rawMessage);
  if (!msg || isViewOnceMessage(rawMessage) || isViewOnceMessage(msg)) {
    return null;
  }

  if (msg.conversation) {
    return { mediaType: "Texto", text: msg.conversation };
  }
  if (msg.extendedTextMessage?.text) {
    return { mediaType: "Texto", text: msg.extendedTextMessage.text };
  }
  if (msg.imageMessage) {
    return { mediaType: "Imagem", text: msg.imageMessage.caption || "" };
  }
  if (msg.videoMessage) {
    return { mediaType: "Vídeo", text: msg.videoMessage.caption || "" };
  }
  if (msg.audioMessage) {
    return { mediaType: msg.audioMessage.ptt ? "Áudio (voz)" : "Áudio", text: "" };
  }
  if (msg.stickerMessage) {
    return { mediaType: "Figurinha", text: "" };
  }
  if (msg.documentMessage) {
    return {
      mediaType: "Documento",
      text: msg.documentMessage.caption || msg.documentMessage.fileName || "",
    };
  }
  if (msg.pollCreationMessage || msg.pollCreationMessageV3) {
    const poll = msg.pollCreationMessage || msg.pollCreationMessageV3;
    return { mediaType: "Enquete", text: poll.name || "" };
  }

  return null;
}

function pruneCache(now) {
  for (const [key, entry] of messageCache.entries()) {
    if (now - entry.savedAt > TTL_MS) {
      messageCache.delete(key);
    }
  }
  while (messageCache.size > MAX_CACHE_ITEMS) {
    const oldestKey = messageCache.keys().next().value;
    messageCache.delete(oldestKey);
  }
}

export function registrarMensagemAntiDelete(webMessage) {
  const groupJid = webMessage?.key?.remoteJid;
  const msgId = webMessage?.key?.id;
  if (!groupJid?.endsWith("@g.us") || !msgId || webMessage?.key?.fromMe) {
    return;
  }

  const rawMessage = webMessage?.message;
  if (!rawMessage || rawMessage.protocolMessage) {
    return;
  }

  const summary = extractSummary(rawMessage);
  if (!summary) {
    return;
  }

  const now = Date.now();
  pruneCache(now);

  messageCache.set(`${groupJid}:${msgId}`, {
    groupJid,
    sender: webMessage.key.participant || "",
    pushName: webMessage.pushName || "Desconhecido",
    mediaType: summary.mediaType,
    text: String(summary.text || "").trim().slice(0, 1500),
    savedAt: now,
  });
}

export async function verificarMensagemApagada(socket, webMessage) {
  const groupJid = webMessage?.key?.remoteJid;
  if (!groupJid?.endsWith("@g.us") || webMessage?.key?.fromMe) {
    return;
  }

  const protocol = webMessage?.message?.protocolMessage;
  if (!protocol || protocol.type !== 0) {
    return;
  }

  if (!isActiveAntiDeleteGroup(groupJid)) {
    return;
  }

  const deletedId = protocol.key?.id;
  if (!deletedId) {
    return;
  }

  const cacheKey = `${groupJid}:${deletedId}`;
  const entry = messageCache.get(cacheKey);
  if (!entry) {
    return;
  }
  messageCache.delete(cacheKey);

  const ownerTarget = OWNER_LID || socket?.user?.id;
  if (!ownerTarget) {
    return;
  }

  let groupName = groupJid;
  try {
    const meta = await socket.groupMetadata(groupJid);
    if (meta?.subject) {
      groupName = meta.subject;
    }
  } catch (_) {}

  const senderClean = String(entry.sender || "").split("@")[0].split(":")[0] || "desconhecido";
  const horario = new Date(entry.savedAt).toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
  });

  const conteudo = entry.text ? `\n📝 *Conteúdo:*\n${entry.text}` : "\n📝 *Conteúdo:* _(sem texto/legenda)_";

  const logText =
    `🗑️ *ANTI-DELETE (Log de Moderação)*\n\n` +
    `👥 *Grupo:* ${groupName}\n` +
    `👤 *Autor:* ${entry.pushName} (${senderClean})\n` +
    `⏰ *Enviada às:* ${horario}\n` +
    `📦 *Tipo:* ${entry.mediaType}` +
    conteudo;

  try {
    await socket.sendMessage(ownerTarget, { text: logText });
  } catch (err) {
    errorLog(`[AntiDelete] Erro ao enviar log para o dono: ${err?.message || err}`);
  }
}
