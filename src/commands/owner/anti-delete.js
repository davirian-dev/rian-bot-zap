import { PREFIX } from "../../config.js";
import { InvalidParameterError, WarningError } from "../../errors/index.js";
import {
  activateAntiDeleteGroup,
  deactivateAntiDeleteGroup,
  isActiveAntiDeleteGroup,
} from "../../utils/database.js";

export default {
  name: "anti-delete",
  description: "Ativa ou desativa o log de mensagens apagadas no PV do dono",
  commands: ["anti-delete", "antidelete"],
  usage: `${PREFIX}anti-delete on | off | status`,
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
      const ativo = isActiveAntiDeleteGroup(remoteJid);
      await sendReply(
        `🛡️ *Anti-Delete:* ${ativo ? "ATIVADO ✅" : "DESATIVADO ❌"}\n` +
          `Use \`${PREFIX}anti-delete on\` ou \`${PREFIX}anti-delete off\`.`,
      );
      return;
    }

    if (action === "on" || action === "1" || action === "ativar") {
      activateAntiDeleteGroup(remoteJid);
      await sendSuccessReply(
        "Anti-delete ativado neste grupo! Mensagens apagadas serão enviadas no PV do dono.",
      );
      return;
    }

    if (action === "off" || action === "0" || action === "desativar") {
      deactivateAntiDeleteGroup(remoteJid);
      await sendSuccessReply("Anti-delete desativado neste grupo!");
      return;
    }

    throw new InvalidParameterError(
      `Opção inválida! Use: ${PREFIX}anti-delete on | off | status`,
    );
  },
};
