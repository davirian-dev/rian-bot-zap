import { OWNER_LID, PREFIX } from "../../config.js";
import { isGroup } from "../../utils/index.js";

export default {
  name: "denunciar",
  description:
    "Encaminha discretamente uma mensagem ofensiva/golpe para a moderação (respondendo à mensagem)",
  commands: ["denunciar", "reportar", "denuncia"],
  usage: `${PREFIX}denunciar [motivo opcional] (respondendo a mensagem)`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    fullArgs,
    isReply,
    replyJid,
    replyText,
    remoteJid,
    userLid,
    pushName,
    socket,
    sendErrorReply,
    sendReact,
    webMessage,
  }) => {
    if (!isGroup(remoteJid)) {
      return await sendErrorReply("Use este comando respondendo uma mensagem dentro do grupo.");
    }

    if (!isReply || !replyJid) {
      return await sendErrorReply(
        `⚠️ Responda a mensagem que deseja denunciar com *${PREFIX}denunciar [motivo]*.`
      );
    }

    const motivo = (fullArgs || "").trim() || "Não especificado";
    let groupName = remoteJid;
    try {
      const meta = await socket.groupMetadata(remoteJid);
      if (meta?.subject) groupName = meta.subject;
    } catch (_) {}

    const infrator = replyJid.split("@")[0];
    const denunciante = (userLid || "").split("@")[0];
    const conteudo = replyText || "[Mídia/Mensagem sem texto]";

    if (OWNER_LID) {
      await socket.sendMessage(OWNER_LID, {
        text:
          `🚨 *DENÚNCIA RECEBIDA (MODERAÇÃO)* 🚨\n\n` +
          `👥 *Grupo:* ${groupName}\n` +
          `⚠️ *Infrator:* @${infrator} (${infrator})\n` +
          `📝 *Motivo:* ${motivo}\n` +
          `💬 *Mensagem denunciada:*\n_"${conteudo}"_\n\n` +
          `🕵️ *Reportado por:* ${pushName || denunciante} (${denunciante})`,
        mentions: [replyJid],
      });
    }

    // Tenta apagar o comando de denúncia para manter discrição no grupo
    try {
      await socket.sendMessage(remoteJid, { delete: webMessage.key });
    } catch (_) {}

    await sendReact("✅");

    try {
      if (userLid) {
        await socket.sendMessage(userLid, {
          text: "✅ Sua denúncia foi enviada discretamente para a moderação do Club Casalzaum. Obrigado por ajudar a manter o grupo seguro!",
        });
      }
    } catch (_) {}
  },
};
