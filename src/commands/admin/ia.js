import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import {
  definirIaNoGrupo,
  definirModoIaGrupo,
  iaAtivaNoGrupo,
  limparMemoriaGrupoIa,
  listarModosIaGrupo,
  obterModoIaGrupo,
  IA_MODOS_GRUPO,
} from "../../services/groupAi.js";

export default {
  name: "ia",
  description: "Ativa, desativa, muda a personalidade ou limpa a memória da IA conversacional no grupo",
  commands: ["ia"],
  usage: `${PREFIX}ia <on|off|modo|limpar|status>`,
  handle: async ({ args, remoteJid, isGroup, prefix, sendSuccessReply, sendReply }) => {
    if (!isGroup) {
      throw new InvalidParameterError("Este comando só funciona em grupos!");
    }

    const acao = String(args[0] || "").trim().toLowerCase();
    const p = prefix || PREFIX;

    if (acao === "on" || acao === "1" || acao === "ativar") {
      definirIaNoGrupo(remoteJid, true);
      const modoAtual = obterModoIaGrupo(remoteJid);
      const infoModo = IA_MODOS_GRUPO[modoAtual] || IA_MODOS_GRUPO.normal;
      await sendSuccessReply(
        `IA conversacional ativada neste grupo! 👑\n` +
        `🎭 *Personalidade:* ${infoModo.nome}\n\n` +
        `Para falar comigo, me marque, responda uma mensagem minha ou chame pelo nome.\n` +
        `💡 _Admins podem trocar o estilo com \`${p}ia modo\`._`
      );
      return;
    }

    if (acao === "off" || acao === "0" || acao === "desativar") {
      definirIaNoGrupo(remoteJid, false);
      await sendSuccessReply("IA conversacional desativada neste grupo.");
      return;
    }

    if (acao === "modo" || acao === "personalidade" || acao === "estilo") {
      const novoModo = String(args[1] || "").trim();
      if (!novoModo) {
        const atual = obterModoIaGrupo(remoteJid);
        const lista = listarModosIaGrupo()
          .map((m) => `• *${m.chave}*${m.chave === atual ? " ✅" : ""} — ${m.descricao}`)
          .join("\n");
        await sendReply(
          `🎭 *Personalidades disponíveis da IA:*\n\n${lista}\n\n👉 Use: *${p}ia modo <nome>* (ex.: \`${p}ia modo sensual\`)`
        );
        return;
      }

      const aplicado = definirModoIaGrupo(remoteJid, novoModo);
      if (!aplicado) {
        const chaves = listarModosIaGrupo().map((m) => m.chave).join(" | ");
        throw new InvalidParameterError(`Personalidade inválida! Use: ${p}ia modo <${chaves}>`);
      }

      await sendSuccessReply(
        `🎭 Personalidade da IA alterada para *${aplicado.nome}* neste grupo!\n_${aplicado.descricao}_`
      );
      return;
    }

    if (acao === "limpar" || acao === "reset") {
      limparMemoriaGrupoIa(remoteJid);
      await sendSuccessReply("Histórico e fichas da IA apagados neste grupo.");
      return;
    }

    if (acao === "status") {
      const status = iaAtivaNoGrupo(remoteJid) ? "ATIVADA" : "DESATIVADA";
      const modoAtual = obterModoIaGrupo(remoteJid);
      const infoModo = IA_MODOS_GRUPO[modoAtual] || IA_MODOS_GRUPO.normal;
      await sendReply(
        `🤖 Status da IA neste grupo: *${status}*\n🎭 Personalidade: *${infoModo.nome}* (\`${modoAtual}\`)`
      );
      return;
    }

    throw new InvalidParameterError(
      `Use: ${p}ia on | ${p}ia off | ${p}ia modo <normal|sensual|provocador|misterio|festa|salvador|elas> | ${p}ia limpar | ${p}ia status`
    );
  },
};
