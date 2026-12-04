/**
 * Evento chamado quando um usuário
 * entra ou sai de um grupo de WhatsApp.
 *
 * @author Dev Gui
 */
import { exitMessage, welcomeMessage } from "../messages.js";
import { obterMensagemBoasVindasGrupo } from "../services/groupWelcomeSelector.js";
import { obterMensagemSaidaGrupo } from "../services/groupExitSelector.js";
import {
  isActiveExitGroup,
  isActiveGroup,
  isActiveWelcomeGroup,
} from "../utils/database.js";
import { extractUserLid, onlyNumbers } from "../utils/index.js";
import { errorLog } from "../utils/logger.js";

const recentParticipantEvents = new Map();
const DEDUP_TTL_MS = 10_000;

/**
 * Coleta todos os identificadores numéricos possíveis de um participante
 * (id, lid, phoneNumber, jid, pn) para evitar disparo duplicado entre
 * eventos `group-participants.update` e stubs de `messages.upsert`.
 */
function extractParticipantDedupIds(data) {
  let obj = data;
  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data);
      if (parsed && typeof parsed === "object") {
        obj = parsed;
      }
    } catch (_) {
      // string simples (JID/LID)
    }
  }

  const candidates = [];
  if (typeof obj === "string") {
    candidates.push(obj);
  } else if (obj && typeof obj === "object") {
    for (const field of ["id", "lid", "phoneNumber", "jid", "pn"]) {
      if (obj[field]) candidates.push(obj[field]);
    }
  }

  const ids = new Set();
  for (const raw of candidates) {
    const num = onlyNumbers(raw);
    if (num) ids.add(num);
  }
  return [...ids];
}

export async function onGroupParticipantsUpdate({
  data,
  remoteJid,
  socket,
  action,
}) {
  try {
    if (!remoteJid.endsWith("@g.us")) {
      return;
    }

    if (!isActiveGroup(remoteJid)) {
      return;
    }

    const userLid = extractUserLid(data);
    const userNumber = onlyNumbers(userLid);
    const dedupIds = extractParticipantDedupIds(data);

    if (dedupIds.length > 0 && (action === "add" || action === "remove")) {
      const now = Date.now();
      const dedupKeys = dedupIds.map((id) => `${remoteJid}:${action}:${id}`);

      if (
        dedupKeys.some((key) => {
          const lastSeen = recentParticipantEvents.get(key);
          return lastSeen && now - lastSeen < DEDUP_TTL_MS;
        })
      ) {
        return;
      }

      for (const key of dedupKeys) {
        recentParticipantEvents.set(key, now);
      }
      if (recentParticipantEvents.size > 500) {
        for (const [k, ts] of recentParticipantEvents) {
          if (now - ts >= DEDUP_TTL_MS) recentParticipantEvents.delete(k);
        }
      }
    }

    if (isActiveWelcomeGroup(remoteJid) && action === "add") {
      let grupoNome = "";
      try {
        const meta = await socket.groupMetadata(remoteJid);
        if (meta && meta.subject) {
          grupoNome = meta.subject;
        }
      } catch (_) {}

      // Seleciona a mensagem especializada para o grupo específico (Portaria, Geral, Casais, etc.)
      const templateWelcome = grupoNome ? obterMensagemBoasVindasGrupo(grupoNome) : welcomeMessage;
      const hasMemberMention = templateWelcome.includes("@member");

      const mentions = [];
      let finalWelcomeMessage = templateWelcome;

      if (hasMemberMention && userNumber) {
        finalWelcomeMessage = templateWelcome.replace(
          /@member/g,
          `@${userNumber}`,
        );
        mentions.push(userLid);
      }

      await socket.sendMessage(remoteJid, {
        text: finalWelcomeMessage,
        mentions,
      });

      console.log(`[Welcome] ✅ Boas-vindas enviada para @${userNumber} no grupo "${grupoNome || remoteJid}"!`);
    } else if (isActiveExitGroup(remoteJid) && action === "remove") {
      let grupoNome = "";
      try {
        const meta = await socket.groupMetadata(remoteJid);
        if (meta && meta.subject) {
          grupoNome = meta.subject;
        }
      } catch (_) {}

      // Seleciona a mensagem especializada de saída para o grupo específico (Portaria, Geral, etc.)
      const templateExit = grupoNome ? obterMensagemSaidaGrupo(grupoNome) : exitMessage;
      const hasMemberMention = templateExit.includes("@member");

      const mentions = [];
      let finalExitMessage = templateExit;

      if (hasMemberMention && userNumber) {
        finalExitMessage = templateExit.replace(/@member/g, `@${userNumber}`);
        mentions.push(userLid);
      }

      await socket.sendMessage(remoteJid, {
        text: finalExitMessage,
        mentions,
      });
    }
  } catch (error) {
    errorLog(`Erro em onGroupParticipantsUpdate: ${error.message}`);
    errorLog(JSON.stringify(error, null, 2));
  }
}
