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
  getExitMessage,
  getWelcomeMessage,
  isActiveExitGroup,
  isActiveGroup,
  isActiveWelcomeGroup,
} from "../utils/database.js";
import { extractUserLid, onlyNumbers } from "../utils/index.js";
import { errorLog } from "../utils/logger.js";
import { loadBlacklist } from "../commands/admin/blacklist.js";
import { agendarPesquisaSaida } from "../services/exitFeedbackService.js";
import { ehGrupoFutGamer } from "../services/futgamer.js";
import {
  notificarEntradaMembro,
  notificarRemocaoMembro,
} from "../services/memberOnboardingService.js";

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

function isCommunityAnnouncementGroup(meta) {
  return Boolean(meta?.isCommunityAnnounce || meta?.isCommunity);
}

const SILENT_WELCOME_GROUP_JIDS = new Set([
  "120363413761989677@g.us", // 💬 Contos Eróticos | Club Casalzaum (somente contos)
]);

function isSilentWelcomeGroup(remoteJid, grupoNome = "") {
  if (SILENT_WELCOME_GROUP_JIDS.has(remoteJid)) return true;
  const norm = String(grupoNome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return norm.includes("contos eroticos") || norm.includes("promocoes");
}

function applyMemberPlaceholder(template, userLid) {
  const hasMemberMention = template.includes("@member");
  const mentions = [];
  let text = template;

  if (hasMemberMention) {
    const userNumber = onlyNumbers(userLid);
    if (userNumber) {
      text = template.replaceAll("@member", `@${userNumber}`);
      mentions.push(userLid);
    }
  }

  return { text, mentions };
}

export async function onGroupParticipantsUpdate({
  data,
  remoteJid,
  socket,
  action,
  author,
}) {
  try {
    if (!remoteJid.endsWith("@g.us")) {
      return;
    }

    if (!isActiveGroup(remoteJid)) {
      return;
    }

    // Sala FutGamer: sem boas-vindas do Club, sem pesquisa de saída no PV,
    // sem blacklist do Club. (Boas-vindas FutGamer fica pra lote futuro.)
    if (ehGrupoFutGamer(remoteJid)) {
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

    if (action === "add") {
      const bannedNums = new Set(loadBlacklist().map((item) => item.num));
      const matchedId = dedupIds.find((id) => bannedNums.has(id)) || (bannedNums.has(userNumber) ? userNumber : "");
      if (matchedId) {
        const removeTarget = userLid || `${matchedId}@s.whatsapp.net`;
        await socket.groupParticipantsUpdate(remoteJid, [removeTarget], "remove");
        await socket.sendMessage(remoteJid, {
          text: `🚫 *Lista Negra:* ${matchedId} foi removido automaticamente ao tentar entrar.`,
        });
        return;
      }
    }

    if (action === "add") {
      let grupoNome = "";
      let meta = null;
      try {
        meta = await socket.groupMetadata(remoteJid);
        if (meta && meta.subject) {
          grupoNome = meta.subject;
        }
      } catch (_) {}

      if (isCommunityAnnouncementGroup(meta)) {
        return;
      }

      if (isActiveWelcomeGroup(remoteJid) && !isSilentWelcomeGroup(remoteJid, grupoNome)) {
        // Seleciona a mensagem especializada para o grupo específico (Portaria, Geral, Casais, etc.)
        const templateWelcome = grupoNome
          ? obterMensagemBoasVindasGrupo(grupoNome)
          : welcomeMessage || getWelcomeMessage();
        const { text, mentions } = applyMemberPlaceholder(templateWelcome, userLid);

        await socket.sendMessage(remoteJid, {
          text,
          mentions,
        });

        console.log(`[Welcome] ✅ Boas-vindas enviada para @${userNumber} no grupo "${grupoNome || remoteJid}"!`);
      } else if (isActiveWelcomeGroup(remoteJid)) {
        console.log(`[Welcome] ⏭️ Ignorando boas-vindas no grupo "${grupoNome || remoteJid}".`);
      }

      await notificarEntradaMembro({
        socket,
        remoteJid,
        userLid,
        data,
        author,
        grupoNome,
      });
    } else if (action === "remove") {
      let grupoNome = "";
      let meta = null;
      try {
        meta = await socket.groupMetadata(remoteJid);
        if (meta && meta.subject) {
          grupoNome = meta.subject;
        }
      } catch (_) {}

      if (isCommunityAnnouncementGroup(meta)) {
        return;
      }

      await notificarRemocaoMembro({
        socket,
        remoteJid,
        userLid,
        data,
        author,
        grupoNome,
      });

      if (isSilentWelcomeGroup(remoteJid, grupoNome)) {
        return;
      }

      // Mensagem pública de saída desativada para evitar efeito manada;
      // dispara pesquisa discreta no PV apenas para saída voluntária (com travas anti-ban).
      agendarPesquisaSaida({
        remoteJid,
        userLid,
        data,
        author,
        grupoNome,
      });
    }
  } catch (error) {
    errorLog(`Erro em onGroupParticipantsUpdate: ${error.message}`);
    errorLog(JSON.stringify(error, null, 2));
  }
}
