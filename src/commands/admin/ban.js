import { BOT_LID, OWNER_LID, PREFIX } from "../../config.js";
import { DangerError, InvalidParameterError } from "../../errors/index.js";
import { registrarLogModeracao } from "../../services/memberOnboardingService.js";
import { onlyNumbers } from "../../utils/index.js";
import { errorLog } from "../../utils/logger.js";

export default {
  name: "ban",
  description: "Removo um membro do grupo",
  commands: ["ban", "kick"],
  usage: `${PREFIX}ban @marcar_membro motivo

ou respondendo uma mensagem:

${PREFIX}ban motivo`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    isReply,
    socket,
    remoteJid,
    replyLid,
    sendReply,
    userLid,
    sendSuccessReact,
    sendErrorReply,
  }) => {
    try {
      if (!args.length && !isReply) {
        throw new InvalidParameterError(
          "Você precisa mencionar ou marcar um membro!"
        );
      }

      const hasMentionArg = Boolean(args.length && args[0].includes("@"));
      if (!isReply && !hasMentionArg) {
        throw new InvalidParameterError(
          'Você precisa mencionar um membro com "@" ou responder uma mensagem!'
        );
      }

      const userId = hasMentionArg ? `${onlyNumbers(args[0])}@lid` : null;
      const memberToRemoveLid = isReply ? replyLid : userId;
      const motivo = (hasMentionArg ? args.slice(1) : args).join(" ").trim();

      if (!memberToRemoveLid) {
        throw new InvalidParameterError("Membro inválido!");
      }

      if (memberToRemoveLid === userLid) {
        throw new DangerError("Você não pode remover você mesmo!");
      }

      const resolvedOwnerLid = OWNER_LID;

      if (resolvedOwnerLid && memberToRemoveLid === resolvedOwnerLid) {
        throw new DangerError("Você não pode remover o dono do bot!");
      }

      if (BOT_LID && memberToRemoveLid === BOT_LID) {
        throw new DangerError("Você não pode me remover!");
      }

      await socket.groupParticipantsUpdate(
        remoteJid,
        [memberToRemoveLid],
        "remove"
      );

      await sendSuccessReact();
      await sendReply(
        motivo
          ? `🚫 *Moderação:* Membro removido do grupo.\n📌 *Motivo:* ${motivo}`
          : "🚫 *Moderação:* Membro removido do grupo."
      );

      await registrarLogModeracao({
        socket,
        tipo: "ban",
        grupoJid: remoteJid,
        targetJid: memberToRemoveLid,
        admJid: userLid,
        motivo: motivo || "Não informado",
      });
    } catch (error) {
      errorLog(JSON.stringify(error, null, 2));
      await sendErrorReply(
        `Ocorreu um erro ao remover o membro: ${error.message}`
      );
    }
  },
};
