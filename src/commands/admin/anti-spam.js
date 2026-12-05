import { PREFIX } from "../../config.js";
import { InvalidParameterError, WarningError } from "../../errors/index.js";
import {
  activateAntiSpamGroup,
  deactivateAntiSpamGroup,
  isActiveAntiSpamGroup,
} from "../../utils/database.js";

export default {
  name: "anti-spam",
  description: "Ativa ou desativa a proteção contra flood/spam no grupo",
  commands: ["anti-spam", "antispam", "anti-flood", "antiflood"],
  usage: `${PREFIX}anti-spam on | off | status`,
  /**
   * @param {CommandHandleProps} props
   * @returns {Promise<void>}
   */
  handle: async ({ args, isGroup, remoteJid, sendReply, sendSuccessReply }) => {
    if (!isGroup) {
      throw new WarningError("Este comando só pode ser usado em grupos!");
    }

    const action = (args[0] || "").trim().toLowerCase();

    if (!action || action === "status") {
      const ativo = isActiveAntiSpamGroup(remoteJid);
      await sendReply(
        `🛡️ *Anti-Spam / Anti-Flood:* ${ativo ? "ATIVADO ✅" : "DESATIVADO ❌"}\n` +
          `Regra: ≥ 6 msgs em 7s → 1º aviso, 2º mute automático.\n` +
          `Use \`${PREFIX}anti-spam on\` ou \`${PREFIX}anti-spam off\`.`,
      );
      return;
    }

    if (action === "on" || action === "1" || action === "ativar") {
      activateAntiSpamGroup(remoteJid);
      await sendSuccessReply(
        "Anti-spam ativado neste grupo! Flood será avisado na 1ª vez e silenciado na reincidência.",
      );
      return;
    }

    if (action === "off" || action === "0" || action === "desativar") {
      deactivateAntiSpamGroup(remoteJid);
      await sendSuccessReply("Anti-spam desativado neste grupo!");
      return;
    }

    throw new InvalidParameterError(
      `Opção inválida! Use: ${PREFIX}anti-spam on | off | status`,
    );
  },
};
