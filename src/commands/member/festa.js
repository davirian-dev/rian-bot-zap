import { PREFIX } from "../../config.js";

export default {
  name: "festa",
  description:
    "Formata e destaca chamadas de festas, baladas e rolês liberais no grupo",
  commands: ["festa", "role", "evento"],
  usage: `${PREFIX}festa Texto livre da festa
ou:
${PREFIX}festa Nome | Cidade/Local | Data e Hora | Valor/Info`,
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
        `🎉 *Como divulgar uma festa/rolê:*\n\n` +
        `• Jeito rápido: *${PREFIX}festa Sábado 22h na Casa X em Salvador, lista VIP no PV*\n` +
        `• Detalhado: *${PREFIX}festa Nome | Cidade/Local | Data/Hora | Valor/Dress code*`
      );
    }

    const autorTag = userLid ? `@${userLid.split("@")[0]}` : pushName || "Membro";
    let corpo = "";

    if (raw.includes("|")) {
      const parts = raw
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean);
      const [nome, local, dataHora, info] = parts;
      corpo =
        `🎊 *Evento:* ${nome || "Festa Liberal"}\n` +
        (local ? `📍 *Local:* ${local}\n` : "") +
        (dataHora ? `📅 *Data/Hora:* ${dataHora}\n` : "") +
        (info ? `ℹ️ *Detalhes:* ${info}\n` : "");
    } else {
      corpo = `📢 *Detalhes do Rolê:*\n_"${raw}"_\n`;
    }

    await sendReact("🎉");
    await sendText(
      `🎉 *CHAMADA DE FESTA / ROLÊ LIBERAL* 🔥🥂\n\n` +
      `${corpo}\n` +
      `👤 *Divulgado por:* ${autorTag}\n\n` +
      `🔥 _Reaja com 🔥 se você vai | 👀 se tem interesse!_`,
      userLid ? [userLid] : []
    );
  },
};
