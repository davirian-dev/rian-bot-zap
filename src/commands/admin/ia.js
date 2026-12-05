import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import {
  definirIaNoGrupo,
  iaAtivaNoGrupo,
  limparMemoriaGrupoIa,
} from "../../services/groupAi.js";

export default {
  name: "ia",
  description: "Ativa, desativa ou limpa a memória da IA conversacional no grupo",
  commands: ["ia"],
  usage: `${PREFIX}ia <on|off|limpar|status>`,
  handle: async ({ args, remoteJid, isGroup, prefix, sendSuccessReply, sendReply }) => {
    if (!isGroup) {
      throw new InvalidParameterError("Este comando só funciona em grupos!");
    }

    const acao = String(args[0] || "").trim().toLowerCase();
    const p = prefix || PREFIX;

    if (acao === "on" || acao === "1" || acao === "ativar") {
      definirIaNoGrupo(remoteJid, true);
      await sendSuccessReply(
        `IA conversacional ativada neste grupo! Para falar comigo, me marque, responda uma mensagem minha ou chame pelo nome.`
      );
      return;
    }

    if (acao === "off" || acao === "0" || acao === "desativar") {
      definirIaNoGrupo(remoteJid, false);
      await sendSuccessReply("IA conversacional desativada neste grupo.");
      return;
    }

    if (acao === "limpar" || acao === "reset") {
      limparMemoriaGrupoIa(remoteJid);
      await sendSuccessReply("Histórico e fichas da IA apagados neste grupo.");
      return;
    }

    if (acao === "status") {
      const status = iaAtivaNoGrupo(remoteJid) ? "ATIVADA" : "DESATIVADA";
      await sendReply(`Status da IA neste grupo: *${status}*`);
      return;
    }

    throw new InvalidParameterError(
      `Use: ${p}ia on | ${p}ia off | ${p}ia limpar | ${p}ia status`
    );
  },
};
