import { PREFIX } from "../../config.js";
import {
  addGroupFilterWord,
  getGroupFilter,
  removeGroupFilterWord,
  setGroupFilterEnabled,
} from "../../services/wordFilter.js";
import { isGroup } from "../../utils/index.js";

export default {
  name: "filtro",
  description:
    "Ativa/desativa e gerencia o filtro automático de palavras proibidas no grupo",
  commands: ["filtro", "palavrasproibidas", "antipalavrao"],
  usage: `${PREFIX}filtro on | off | listar | add <palavra> | del <palavra>`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    remoteJid,
    sendErrorReply,
    sendSuccessReply,
    sendReply,
  }) => {
    if (!isGroup(remoteJid)) {
      return await sendErrorReply("Este comando só pode ser usado em grupos.");
    }

    const action = (args[0] || "").toLowerCase().trim();
    const rest = args.slice(1).join(" ").trim();

    if (action === "on" || action === "1" || action === "ativar") {
      setGroupFilterEnabled(remoteJid, true);
      return await sendSuccessReply(
        "🛡️ *Filtro de palavras proibidas ATIVADO* neste grupo! Mensagens com termos bloqueados serão apagadas automaticamente."
      );
    }

    if (action === "off" || action === "0" || action === "desativar") {
      setGroupFilterEnabled(remoteJid, false);
      return await sendSuccessReply(
        "🛡️ *Filtro de palavras proibidas DESATIVADO* neste grupo."
      );
    }

    if (action === "add" || action === "adicionar") {
      if (!rest) {
        return await sendErrorReply(`Use: ${PREFIX}filtro add <palavra ou termo>`);
      }
      addGroupFilterWord(remoteJid, rest);
      return await sendSuccessReply(`✅ Termo *"${rest}"* adicionado ao filtro do grupo.`);
    }

    if (action === "del" || action === "remover" || action === "rm") {
      if (!rest) {
        return await sendErrorReply(`Use: ${PREFIX}filtro del <palavra ou termo>`);
      }
      removeGroupFilterWord(remoteJid, rest);
      return await sendSuccessReply(`🗑️ Termo *"${rest}"* removido do filtro do grupo.`);
    }

    if (action === "listar" || action === "list") {
      const cfg = getGroupFilter(remoteJid);
      return await sendReply(
        `🛡️ *FILTRO DE PALAVRAS DO GRUPO*\n\n` +
        `• Status: *${cfg.enabled ? "ATIVADO 🟢" : "DESATIVADO 🔴"}*\n` +
        `• Termos monitorados (${cfg.words.length}):\n` +
        `${cfg.words.map((w) => `• ${w}`).join("\n")}`
      );
    }

    return await sendReply(
      `🛡️ *Como usar o Filtro de Palavras:*\n\n` +
      `• *${PREFIX}filtro on* — Ativa o filtro\n` +
      `• *${PREFIX}filtro off* — Desativa o filtro\n` +
      `• *${PREFIX}filtro add <termo>* — Adiciona palavra proibida\n` +
      `• *${PREFIX}filtro del <termo>* — Remove palavra proibida\n` +
      `• *${PREFIX}filtro listar* — Mostra status e termos ativos`
    );
  },
};
