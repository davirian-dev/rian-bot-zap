import { PREFIX } from "../../config.js";
import {
  getCreatorProfile,
  saveCreatorProfile,
} from "../../services/creatorProfiles.js";
import { onlyNumbers } from "../../utils/index.js";

export default {
  name: "collab",
  description: "Formata e destaca uma chamada para gravação, collab ou RT/SFS no grupo",
  commands: ["collab", "gravacao", "sfs"],
  usage: `${PREFIX}collab [descrição da gravação, cidade ou troca de divulgação]`,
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
    const texto = (fullArgs || "").trim();
    if (!texto) {
      return await sendErrorReply(
        `🤝 Escreva sua chamada de collab.\nExemplo: *${PREFIX}collab Procuro casal em Salvador para gravação neste sábado (Privacy/X).*`
      );
    }

    const userDigits = onlyNumbers(userLid);
    let ficha = getCreatorProfile(userDigits);
    if (!ficha && userDigits) {
      ficha = saveCreatorProfile(userDigits, {
        jid: userLid,
        nomeArtistico: pushName || "Criador(a)",
        pronomes: "Não informado",
        cidade: "Ver chamada de collab",
        nicho: texto.slice(0, 80),
        plataformas: "Criador +18",
        collab: true,
      });
    }
    const autorTag = `@${userLid.split("@")[0]}`;

    const cabecalhoCriador = ficha
      ? `✨ *Criador(a):* ${ficha.nomeArtistico} (${ficha.pronomes}) — ${autorTag}\n` +
        `📍 *Cidade:* ${ficha.cidade} | 🔗 *Plataformas:* ${ficha.plataformas}`
      : `✨ *Criador(a):* ${pushName || "Membro"} — ${autorTag}`;

    await sendReact("🤝");
    await sendText(
      `🎬 *CHAMADA DE COLLAB / DIVULGAÇÃO (RT/SFS)* 🔥\n\n` +
      `${cabecalhoCriador}\n\n` +
      `📣 *Proposta:*\n_"${texto}"_\n\n` +
      `👉 _Interessou? Chama ${autorTag} no PV ou responda esta mensagem!_`,
      [userLid]
    );
  },
};
