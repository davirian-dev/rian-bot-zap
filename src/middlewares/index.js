/**
 * Interceptadores diversos.
 *
 * @author Dev Gui
 */
import { messageHandler } from "./messageHandler.js";
import { onGroupParticipantsUpdate } from "./onGroupParticipantsUpdate.js";
import { onMessage } from "./onMessage.js";

export { messageHandler, onGroupParticipantsUpdate, onMessage };

import { delay } from "baileys";
import { OWNER_LID, OWNER_LIDS } from "../config.js";
import { getPrefix } from "../utils/database.js";

export function verifyPrefix(prefix, groupJid) {
  const groupPrefix = getPrefix(groupJid);
  return prefix === groupPrefix;
}

export function hasTypeAndCommand({ type, command }) {
  return !!type && !!command;
}

export function isLink(text) {
  const cleanText = text.trim();

  if (/^\d+$/.test(cleanText)) {
    return false;
  }

  if (/[.]{2,3}/.test(cleanText)) {
    return false;
  }

  const ipPattern =
    /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  if (ipPattern.test(cleanText.split("/")[0])) {
    return true;
  }

  const urlPattern =
    /(https?:\/\/)?(www\.)?[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}(\/[^\s]*)?/g;

  const matches = cleanText.match(urlPattern);

  if (!matches || matches.length === 0) {
    return false;
  }

  const fileExtensions =
    /\.(txt|pdf|doc|docx|xls|xlsx|ppt|pptx|zip|rar|exe|jpg|jpeg|png|gif|mp4|mp3|avi)$/i;

  return matches.some((match) => {
    const cleanMatch = match.replace(/^https?:\/\//, "").replace(/^www\./, "");

    const matchIndex = cleanText.indexOf(match);

    const beforeMatch = cleanText.substring(0, matchIndex);

    const afterMatch = cleanText.substring(matchIndex + match.length);

    const charBefore = beforeMatch.slice(-1);

    const charAfter = afterMatch.slice(0, 1);

    if (
      charBefore &&
      /[a-zA-Z0-9]/.test(charBefore) &&
      !/[\s\.\,\:\;\!\?\(\)\[\]\{\}]/.test(charBefore)
    ) {
      return false;
    }

    if (
      charAfter &&
      /[a-zA-Z0-9]/.test(charAfter) &&
      !/[\s\.\,\:\;\!\?\(\)\[\]\{\}\/]/.test(charAfter)
    ) {
      return false;
    }

    if (/\s/.test(cleanMatch)) {
      return false;
    }

    if (fileExtensions.test(cleanMatch)) {
      return false;
    }

    const domainPart = cleanMatch.split("/")[0];
    if (domainPart.split(".").length < 2) {
      return false;
    }

    const parts = domainPart.split(".");
    const extension = parts[parts.length - 1];
    if (extension.length < 2) {
      return false;
    }

    try {
      const url = new URL("https://" + cleanMatch);
      return url.hostname.includes(".") && url.hostname.length > 4;
    } catch {
      return false;
    }
  });
}

const OFFICIAL_SAFE_LINK_FRAGMENTS = [
  "whatsapp.com/channel/0029VbEHUMvFnSz2CnO59y3L",
  "t.me/+mRdx7YbjWwk5ZGVh",
  "t.me/casalzaumofc",
  "t.me/+ncfKomCDBQliNjVh",
  "clubcasalzaum.vercel.app",
  "casalzaum",
  "davirian.live",
  "instagram.com",
  "sexlog.com",
  "privacy.com.br",
  "onlyfans.com",
  "x.com",
  "twitter.com",
  "g1.globo.com",
  "uol.com.br",
  "cnnbrasil.com.br",
  "correio24horas.com.br",
  "bahianoticias.com.br",
  "atarde.com.br",
];

const BLOCKED_INVITE_OR_SPAM_DOMAINS = [
  "chat.whatsapp.com",
  "whatsapp.com/channel",
  "wa.me/",
  "api.whatsapp.com",
  "t.me/+",
  "discord.gg/",
  "discord.com/invite",
  "blaze.com",
  "pixbet.com",
  "betano.com",
  "bet365.com",
  "sportingbet.com",
  "1xbet.com",
  "estrelabet.com",
  "superbet.com",
  "esportesdasorte.com",
  "kto.com",
  "stake.com",
  "brazino",
];

const SPAM_PHRASE_PATTERN =
  /\b(ganhe dinheiro|renda extra|urubu do pix|pix premiado|chama no pv|entre no (?:meu |nosso )?grupo|entra no (?:meu |nosso )?grupo|grupo vip gr[aá]tis|pack de fotos|pack vazado|tigrinho|fortune tiger)\b/i;

export function isSpamOrBlockedLink(text, strict = false) {
  if (!text || typeof text !== "string") {
    return false;
  }

  const lower = text.toLowerCase();

  if (strict) {
    return isLink(text);
  }

  if (
    OFFICIAL_SAFE_LINK_FRAGMENTS.some((safe) =>
      lower.includes(safe.toLowerCase()),
    )
  ) {
    return false;
  }

  if (
    BLOCKED_INVITE_OR_SPAM_DOMAINS.some((domain) =>
      lower.includes(domain.toLowerCase()),
    )
  ) {
    return true;
  }

  if (!isLink(text)) {
    return false;
  }

  const urlMatches = text.match(/https?:\/\/[^\s]+/gi) || [];
  if (urlMatches.length >= 3) {
    return true;
  }

  if (SPAM_PHRASE_PATTERN.test(text)) {
    return true;
  }

  return false;
}

export async function isAdmin({ remoteJid, userLid, socket }) {
  const { participants, owner } = await socket.groupMetadata(remoteJid);

  const participant = participants.find(
    (participant) => participant.id === userLid
  );

  if (!participant) {
    return userLid === OWNER_LID;
  }

  const isOwner = userLid === owner || participant.admin === "superadmin";

  const isAdmin = participant.admin === "admin";

  return isOwner || isAdmin;
}

export function isBotOwner({ userLid }) {
  return OWNER_LIDS.includes(userLid);
}

export async function checkPermission({ type, socket, userLid, remoteJid, webMessage }) {
  if (type === "member") {
    return true;
  }

  // Comando de dono do bot (pasta owner): SÓ o dono do bot usa e vê.
  // Decisão do Davi em 16/12/2026 — sem exceção pra admin do grupo,
  // superadmin ou admins oficiais. Admin continua valendo pra pasta admin.
  if (type === "owner") {
    return isBotOwner({ userLid });
  }

  // Lista de administradores oficiais Davi & Mari / Casalzaum
  const adminIdentifiers = [
    OWNER_LID,
    "160602467102822",
    "69128186527844",
    "5571936181632",
    "557181349593",
    "557199295905"
  ];

  const isSenderAdmin = Boolean(
    webMessage?.key?.fromMe ||
    (userLid && adminIdentifiers.some((id) => userLid.includes(id))) ||
    (remoteJid && adminIdentifiers.some((id) => remoteJid.includes(id)))
  );

  // Se NÃO for grupo (for conversa no privado), exige que seja administrador / Davi & Mari
  if (!remoteJid || !remoteJid.endsWith("@g.us")) {
    return isSenderAdmin;
  }

  // Se o usuário for um dos donos/admins globais, tem acesso total em qualquer grupo
  if (isSenderAdmin) {
    return true;
  }

  try {
    await delay(500);

    const { participants, owner } = await socket.groupMetadata(remoteJid);

    const participant = participants.find(
      (participant) => participant.id === userLid
    );

    if (!participant) {
      return false;
    }

    const isBotOwner = OWNER_LIDS.includes(userLid);

    const isOwner = userLid === owner || participant.admin === "superadmin";

    const isAdmin = isOwner || participant.admin === "admin";

    const ownerStillInGroup = participants.some(
      (participant) => participant.id === owner
    );

    const hasSuperAdmin = participants.some(
      (participant) => participant.admin === "superadmin"
    );

    if (type === "admin") {
      return isOwner || isAdmin || isBotOwner;
    }

    if (type === "owner") {
      if (isBotOwner) {
        return true;
      }

      if (isOwner) {
        return true;
      }

      if (!ownerStillInGroup || !hasSuperAdmin) {
        return isAdmin;
      }

      return false;
    }

    return false;
  } catch (error) {
    return false;
  }
}
