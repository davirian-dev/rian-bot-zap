import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import {
  activateHotModeGroup,
  deactivateHotModeGroup,
  isHotModeDisabledGroup,
} from "../../utils/database.js";

export default {
  name: "modo-hot",
  description: "Ativa ou desativa comandos +18/liberais neste grupo",
  commands: ["modo-hot", "modohot", "hotmode"],
  usage: `${PREFIX}modo-hot on | off | status`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, remoteJid, isGroup, sendSuccessReply, sendReply, sendWarningReply }) => {
    if (!isGroup) {
      return sendWarningReply("Este comando só pode ser usado dentro de grupos.");
    }

    const opt = (args[0] || "").toLowerCase().trim();

    if (opt === "status") {
      const disabled = isHotModeDisabledGroup(remoteJid);
      return sendReply(
        `🔞 *MODO +18 NESTE GRUPO:* ${disabled ? "🔒 *DESATIVADO* (apenas comandos normais)" : "🔥 *ATIVADO* (todos os jogos e comandos +18 liberados)"}`
      );
    }

    if (opt === "off" || opt === "0" || opt === "desativar") {
      deactivateHotModeGroup(remoteJid);
      return sendSuccessReply(
        "Modo +18 *DESATIVADO* neste grupo! 🔒 Comandos adultos/liberais ficam bloqueados aqui."
      );
    }

    if (opt === "on" || opt === "1" || opt === "ativar") {
      activateHotModeGroup(remoteJid);
      return sendSuccessReply(
        "Modo +18 *ATIVADO* neste grupo! 🔥 Todos os jogos e dinâmicas liberais estão liberados."
      );
    }

    throw new InvalidParameterError("Use `on`, `off` ou `status`!");
  },
};
