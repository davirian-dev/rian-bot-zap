/**
 * Comando: !bannegra / !blacklist / !desban / !listanegra
 * Banimento com Lista Negra Permanente
 */

import fs from "node:fs";
import path from "node:path";
import { BOT_LID, OWNER_LID, PREFIX } from "../../config.js";
import { registrarLogModeracao } from "../../services/memberOnboardingService.js";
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

function extractTarget({ webMessage, args, isReply, replyLid }) {
  const mentioned = webMessage?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
  if (mentioned) {
    return { jid: mentioned, num: onlyNumbers(mentioned), usedArg0: Boolean(args?.[0]?.includes("@")) };
  }

  if (isReply && replyLid) {
    return { jid: replyLid, num: onlyNumbers(replyLid), usedArg0: false };
  }

  const quotedParticipant = webMessage?.message?.extendedTextMessage?.contextInfo?.participant;
  if (quotedParticipant) {
    return { jid: quotedParticipant, num: onlyNumbers(quotedParticipant), usedArg0: false };
  }

  const rawArg = args?.[0];
  if (rawArg) {
    const num = onlyNumbers(rawArg);
    if (num) {
      const jid = rawArg.includes("@") ? `${num}@lid` : `${num}@s.whatsapp.net`;
      return { jid, num, usedArg0: true };
    }
  }

  return { jid: "", num: "", usedArg0: false };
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
    isReply,
    replyLid,
    userLid,
    commandName,
    webMessage,
    sendSuccessReply,
    sendErrorReply,
  }) => {
    const cmd = (commandName || "").toLowerCase();
    const banned = loadBlacklist();
    const { jid: targetJid, num: targetNum, usedArg0 } = extractTarget({
      webMessage,
      args,
      isReply,
      replyLid,
    });

    if (cmd === "listanegra" && !targetNum) {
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

    if (
      (userLid && onlyNumbers(userLid) === targetNum) ||
      (OWNER_LID && onlyNumbers(OWNER_LID) === targetNum) ||
      (BOT_LID && onlyNumbers(BOT_LID) === targetNum)
    ) {
      await sendErrorReply("Não é permitido colocar você mesmo, o dono ou o bot na lista negra.");
      return;
    }

    const reasonArgs = usedArg0 ? args?.slice(1) : args;
    const reason = reasonArgs?.join(" ").trim() || "Violação das regras do grupo";

    if (!banned.some((item) => item.num === targetNum)) {
      banned.push({
        num: targetNum,
        jid: targetJid,
        reason,
        bannedAt: new Date().toISOString(),
      });
      saveBlacklist(banned);
    }

    let removedMsg = "";
    if (remoteJid.endsWith("@g.us")) {
      try {
        await socket.groupParticipantsUpdate(remoteJid, [targetJid], "remove");
        removedMsg = "Banido e adicionado à Lista Negra";
      } catch {
        removedMsg = "Adicionado à Lista Negra (não estava no grupo ou sem permissão para remover)";
      }
    } else {
      removedMsg = "Adicionado à Lista Negra";
    }

    await socket.sendMessage(remoteJid, {
      text: `🚫 *${removedMsg}:* ${targetNum}\n📌 *Motivo:* ${reason}`,
    });

    await registrarLogModeracao({
      socket,
      tipo: "blacklist",
      grupoJid: remoteJid,
      targetJid,
      admJid: userLid,
      motivo: reason,
    });
  },
};
