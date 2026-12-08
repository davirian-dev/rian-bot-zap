/**
 * Comando: !bannegra / !blacklist / !desban / !listanegra
 * Banimento com Lista Negra Permanente
 */

import fs from "node:fs";
import path from "node:path";
import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";

const BLACKLIST_FILE = path.resolve(process.cwd(), "database", "blacklist.json");

function ensureBlacklistFile() {
  const dir = path.dirname(BLACKLIST_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(BLACKLIST_FILE)) {
    fs.writeFileSync(BLACKLIST_FILE, JSON.stringify({ banned: [] }, null, 2), "utf-8");
  }
}

export function loadBlacklist() {
  ensureBlacklistFile();
  try {
    const raw = fs.readFileSync(BLACKLIST_FILE, "utf-8");
    const data = JSON.parse(raw);
    return Array.isArray(data.banned) ? data.banned : [];
  } catch {
    return [];
  }
}

function saveBlacklist(banned) {
  ensureBlacklistFile();
  fs.writeFileSync(BLACKLIST_FILE, JSON.stringify({ banned }, null, 2), "utf-8");
}

function extractTarget({ webMessage, args }) {
  const mentioned = webMessage?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
  if (mentioned) {
    return { jid: mentioned, num: onlyNumbers(mentioned) };
  }

  const quotedParticipant = webMessage?.message?.extendedTextMessage?.contextInfo?.participant;
  if (quotedParticipant) {
    return { jid: quotedParticipant, num: onlyNumbers(quotedParticipant) };
  }

  const rawArg = args?.[0];
  if (rawArg) {
    const num = onlyNumbers(rawArg);
    if (num) {
      return { jid: `${num}@s.whatsapp.net`, num };
    }
  }

  return { jid: "", num: "" };
}

export default {
  name: "blacklist",
  description: "Bane um membro do grupo e bloqueia sua reentrada na lista negra",
  commands: ["bannegra", "blacklist", "desban", "listanegra"],
  usage: `${PREFIX}bannegra @usuario [motivo] | ${PREFIX}desban <numero> | ${PREFIX}listanegra`,

  handle: async ({
    socket,
    remoteJid,
    args,
    commandName,
    webMessage,
    sendSuccessReply,
    sendErrorReply,
  }) => {
    const cmd = (commandName || "").toLowerCase();
    const banned = loadBlacklist();

    if (cmd === "listanegra") {
      if (banned.length === 0) {
        await sendSuccessReply("A lista negra está vazia.");
        return;
      }
      const lista = banned
        .map((item, idx) => `${idx + 1}. ${item.num} — ${item.reason || "Sem motivo"}`)
        .join("\n");
      await socket.sendMessage(remoteJid, {
        text: `🚫 *LISTA NEGRA (${banned.length}):*\n\n${lista}`,
      });
      return;
    }

    const { jid: targetJid, num: targetNum } = extractTarget({ webMessage, args });
    if (!targetNum) {
      await sendErrorReply(
        `Mencione o usuário, responda a mensagem dele ou informe o número. Ex: ${PREFIX}bannegra @usuario motivo`
      );
      return;
    }

    if (cmd === "desban") {
      const updated = banned.filter((item) => item.num !== targetNum);
      if (updated.length === banned.length) {
        await sendErrorReply("Esse usuário não está na lista negra.");
        return;
      }
      saveBlacklist(updated);
      await sendSuccessReply(`*${targetNum}* foi removido da lista negra.`);
      return;
    }

    const reason = args?.slice(1).join(" ").trim() || "Violação das regras do grupo";
    if (!banned.some((item) => item.num === targetNum)) {
      banned.push({
        num: targetNum,
        jid: targetJid,
        reason,
        bannedAt: new Date().toISOString(),
      });
      saveBlacklist(banned);
    }

    if (remoteJid.endsWith("@g.us")) {
      await socket.groupParticipantsUpdate(remoteJid, [targetJid], "remove");
    }

    await socket.sendMessage(remoteJid, {
      text: `🚫 *Banido e adicionado à Lista Negra:* ${targetNum}\n📌 *Motivo:* ${reason}`,
    });
  },
};
