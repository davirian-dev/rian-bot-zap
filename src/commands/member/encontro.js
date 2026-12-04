import { PREFIX } from "../../config.js";
import {
  getCreatorProfile,
  saveCreatorProfile,
} from "../../services/creatorProfiles.js";
import { onlyNumbers } from "../../utils/index.js";

export default {
  name: "encontro",
  description:
    "Publica card de apresentação para encontros entre casais, solteiras e solteiros",
  commands: ["encontro", "date", "casais"],
  usage: `${PREFIX}encontro Texto livre do que procura
ou:
${PREFIX}encontro Perfil (Casal/Solteira/Solteiro) | Cidade | O que procura`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    fullArgs,
    userLid,
    pushName,
    sendErrorReply,
    sendText,
    sendReact,
  }) => {
    const raw = (fullArgs || "").trim();
    if (!raw) {
      return await sendErrorReply(
        `🔥 *Como publicar um card de encontro:*\n\n` +
        `• Jeito rápido: *${PREFIX}encontro Casal HM de Salvador procurando solteira pra sábado*\n` +
        `• Detalhado: *${PREFIX}encontro Perfil | Cidade | O que procura*`
      );
    }

    const userDigits = onlyNumbers(userLid || "");
    const ficha = getCreatorProfile(userDigits);
    const autorTag = userLid ? `@${userLid.split("@")[0]}` : pushName || "Membro";

    const extraFicha = ficha
      ? `🏳️‍🌈 *Pronomes:* ${ficha.pronomes} | 📍 *Base:* ${ficha.cidade}\n`
      : "";

    let corpo = "";
    if (raw.includes("|")) {
      const parts = raw
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean);
      const [perfil, cidade, busca] = parts;
      if (!ficha && userDigits) {
        saveCreatorProfile(userDigits, {
          jid: userLid,
          nomeArtistico: pushName || perfil || "Casal/Membro",
          pronomes: "Não informado",
          cidade: cidade || "Não informada",
          nicho: perfil || "Casal / Encontros",
          plataformas: "WhatsApp / Club Casalzaum",
          collab: true,
        });
      }
      corpo =
        `💑 *Perfil:* ${perfil || "Membro"}\n` +
        (cidade ? `📍 *Cidade/Região:* ${cidade}\n` : "") +
        (busca ? `🎯 *Procurando:* ${busca}\n` : "");
    } else {
      if (!ficha && userDigits) {
        saveCreatorProfile(userDigits, {
          jid: userLid,
          nomeArtistico: pushName || "Casal/Membro",
          pronomes: "Não informado",
          cidade: "Ver anúncio",
          nicho: raw.slice(0, 80),
          plataformas: "WhatsApp / Club Casalzaum",
          collab: true,
        });
      }
      corpo = `💬 *Apresentação:*\n_"${raw}"_\n`;
    }

    await sendReact("🔥");
    await sendText(
      `🥂 *ENCONTRO — CASAIS & SOLTEIRAS (+18)* 🔥\n\n` +
      `👤 *Quem postou:* ${autorTag}\n` +
      `${extraFicha}\n` +
      `${corpo}\n` +
      `👉 _Curtiu o perfil? Chama ${autorTag} no PV com educação e sigilo!_ ✨`,
      userLid ? [userLid] : []
    );
  },
};
