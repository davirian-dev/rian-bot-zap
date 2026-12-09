import { BOT_LID, OWNER_LID } from "../../config.js";
import { DangerError, InvalidParameterError } from "../../errors/index.js";
import { registrarLogModeracao } from "../../services/memberOnboardingService.js";
import { onlyNumbers } from "../../utils/index.js";
import { errorLog } from "../../utils/logger.js";
import { addWarn, getWarnLimit } from "../../utils/warnSystem.js";

export default {
  name: "warn",
  description: "Aplica advertência a um membro.",
  commands: ["warn", "adv", "advertir", "adverter", "advt"],
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    isReply,
    replyLid,
    remoteJid,
    userLid,
    sendReply,
    sendErrorReply,
    socket,
  }) => {
    try {
      if (!args.length && !isReply) {
        throw new InvalidParameterError(
          "Mencione um usuário ou responda a uma mensagem.",
        );
      }

      const hasMentionArg = Boolean(args.length && args[0].includes("@"));
      if (!isReply && !hasMentionArg) {
        throw new InvalidParameterError(
          'Use "@" ao mencionar um usuário ou responda a mensagem dele.',
        );
      }

      const targetLid = isReply ? replyLid : `${onlyNumbers(args[0])}@lid`;

      if (!targetLid) {
        throw new InvalidParameterError("Membro inválido!");
      }

      if (targetLid === userLid) {
        throw new DangerError("Você não pode se advertir!");
      }

      if (targetLid === BOT_LID || targetLid === OWNER_LID) {
        throw new DangerError("Não é possível advertir este usuário.");
      }

      const reason =
        (hasMentionArg ? args.slice(1) : args).join(" ").trim() ||
        "Advertência genérica";
      const newCount = addWarn(remoteJid, targetLid, reason);
      const limit = getWarnLimit(remoteJid);

      await sendReply(
        `⚠️ *@${targetLid.split("@")[0]}* foi advertido!\n` +
          `📌 *Motivo:* ${reason}\n` +
          `📊 *Total:* ${newCount}/${limit} advertências`,
        [targetLid],
      );

      if (newCount >= limit) {
        await socket.groupParticipantsUpdate(remoteJid, [targetLid], "remove");

        await sendReply(
          `🚫 *Moderação:* Limite de advertências atingido (${newCount}/${limit}). Usuário removido.\n📌 *Motivo:* ${reason}`,
        );

        await registrarLogModeracao({
          socket,
          tipo: "warn_ban",
          grupoJid: remoteJid,
          targetJid: targetLid,
          admJid: userLid,
          motivo: reason,
          extra: `📊 *Advertências:* ${newCount}/${limit}`,
        });
      } else {
        await registrarLogModeracao({
          socket,
          tipo: "warn",
          grupoJid: remoteJid,
          targetJid: targetLid,
          admJid: userLid,
          motivo: reason,
          extra: `📊 *Advertências:* ${newCount}/${limit}`,
        });
      }
    } catch (error) {
      errorLog(JSON.stringify(error, null, 2));
      await sendErrorReply(`Erro: ${error.message}`);
    }
  },
};
