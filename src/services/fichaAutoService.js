import { saveCreatorProfile } from "./creatorProfiles.js";
import {
  detectFreeOrderProfile,
  syncPerfilParaSite,
} from "../commands/member/setperfil.js";
import { onlyNumbers } from "../utils/index.js";
import { infoLog } from "../utils/logger.js";

/**
 * Reconhece a ficha no formato "🔥 Ficha Membro — Club Casalzaum"
 * (gerada pelo site/triagem) enviada no PV do bot e salva o perfil
 * automaticamente, sem precisar do comando !setperfil.
 */

function campo(texto, rotulo) {
  const re = new RegExp(
    rotulo + "\\s*:\\*?\\s*(.+?)(?=\\n[^\\n]*?(?:Perfil|Tipo|Cidade|Procura|Sobre|Diretório)\\s*:|$)",
    "is",
  );
  const m = texto.match(re);
  return m ? m[1].replace(/\*/g, "").trim() : "";
}

export function ehFichaMembro(texto) {
  return /ficha membro/i.test(texto || "") && /perfil\s*:/i.test(texto || "");
}

export async function salvarFichaMembro({ texto, userDigits, jid }) {
  const nome = campo(texto, "Perfil");
  const tipoRaw = campo(texto, "Tipo");
  const cidadeRaw = campo(texto, "Cidade");
  const procura = campo(texto, "Procura");
  const sobre = campo(texto, "Sobre");
  if (!nome || !tipoRaw) return null;

  const tipo = /trisal/i.test(tipoRaw)
    ? "Trisal"
    : /casal/i.test(tipoRaw)
      ? tipoRaw.replace(/\(.*?\)/g, "").trim()
      : /solteira|mulher/i.test(tipoRaw)
        ? "Solteira"
        : "Solteiro";
  const cidade = cidadeRaw
    ? cidadeRaw.replace(/\s*-\s*([A-Za-z]{2})\s*$/, "/$1").trim()
    : "Salvador/BA";
  const extras = [procura && `Procura: ${procura}`, sobre]
    .filter(Boolean)
    .join(" • ")
    .slice(0, 400);

  const parts = [nome, tipo, cidade, extras].filter(Boolean);
  const quick = detectFreeOrderProfile(parts, texto, null);
  if (!quick) return null;

  const saved = saveCreatorProfile(userDigits, {
    jid: jid || "",
    nomeArtistico: nome,
    categoria: quick.categoria,
    situacaoCasal: quick.situacaoCasal,
    conjugeJid: "",
    papelClub: quick.papelClub,
    isCriador: quick.isCriador,
    isLiberal: true,
    nicho: `${quick.categoria} • ${quick.papelClub}`,
    pronomes: quick.pronomes,
    cidade: quick.cidade,
    extras,
    plataformas: extras || quick.papelClub,
    pv: quick.pv,
    collab: quick.pv === "Liberado 🔓",
  });
  const synced = await syncPerfilParaSite(userDigits, saved);
  infoLog(`[FichaAuto] Perfil salvo automaticamente: ${nome} (${quick.categoria}).`);
  return { saved, synced };
}

export async function handleFichaMembroPv(socket, webMessage, texto) {
  if (!ehFichaMembro(texto)) return false;
  const remoteJid = webMessage.key.remoteJid;
  const alt = webMessage.key.remoteJidAlt || "";
  const userDigits = onlyNumbers(
    alt.endsWith("@s.whatsapp.net") ? alt : remoteJid,
  );
  if (!userDigits) return false;
  try {
    const result = await salvarFichaMembro({ texto, userDigits, jid: remoteJid });
    if (!result) return false;
    const { saved, synced } = result;
    await socket.sendMessage(remoteJid, {
      text:
        `✅ *Ficha salva automaticamente, ${saved.nomeArtistico}!*\n\n` +
        `🏷️ *Tipo:* ${saved.categoria}\n` +
        `📍 *Cidade:* ${saved.cidade}\n` +
        `💬 *PV:* ${saved.pv}\n` +
        (synced
          ? `🌐 Sua ficha foi pro diretório do site (pendente de aprovação da moderação).\n`
          : ``) +
        `\nVeja seu card com *!perfil* e quem é quem com *!perfis*. Bem-vindo(a) ao Club! 🥂`,
    });
    return true;
  } catch (_) {
    return false;
  }
}
