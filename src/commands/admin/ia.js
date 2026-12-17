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
import {
  TONS_IA_LOCAL,
  backendIaLocalConfigurado,
  configIaLocalGrupo,
  definirIaLocalGrupo,
  iaLocalHabilitadaGlobal,
} from "../../services/iaLocal.js";
import { isBotOwner } from "../../middlewares/index.js";

export default {
  name: "ia",
  description: "Ativa, desativa, muda a personalidade ou limpa a memória da IA conversacional no grupo",
  commands: ["ia"],
  usage: `${PREFIX}ia <on|off|modo|limpar|status|local on|local off|local status|tom>`,
  handle: async ({ args, remoteJid, isGroup, prefix, userLid, webMessage, sendSuccessReply, sendReply }) => {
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

    if (acao === "local") {
      const sub = String(args[1] || "status").trim().toLowerCase();
      if (sub === "on" || sub === "ativar") {
        // Teste interno: só o dono liga IA local num grupo (demo/teste).
        if (!webMessage?.key?.fromMe && !isBotOwner({ userLid })) {
          throw new InvalidParameterError("IA local em teste interno: só o dono do bot pode ligar neste grupo.");
        }
        definirIaLocalGrupo(remoteJid, { ligado: true, interno: true });
        await sendSuccessReply(
          iaLocalHabilitadaGlobal() && backendIaLocalConfigurado()
            ? "🧠 IA local (modelo próprio) ligada neste grupo."
            : "🧠 IA local marcada como ligada neste grupo, mas ainda em preparação: falta ligar o backend na VPS. Quando ligar, já entra valendo aqui."
        );
        return;
      }
      if (sub === "off" || sub === "desativar") {
        if (!webMessage?.key?.fromMe && !isBotOwner({ userLid })) {
          throw new InvalidParameterError("IA local em teste interno: só o dono do bot pode desligar neste grupo.");
        }
        definirIaLocalGrupo(remoteJid, { ligado: false, interno: false });
        await sendSuccessReply("🧠 IA local desligada neste grupo.");
        return;
      }
      const cfg = configIaLocalGrupo(remoteJid);
      await sendReply(
        `🧠 *IA LOCAL (modelo próprio)*\n` +
        `• Neste grupo: *${cfg.ligado ? "LIGADA" : "DESLIGADA"}*\n` +
        `• Tom: *${cfg.tom}*\n` +
        `• Backend na VPS: *${iaLocalHabilitadaGlobal() && backendIaLocalConfigurado() ? "ativo" : "em preparação"}*`
      );
      return;
    }

    if (acao === "tom") {
      const tom = String(args[1] || "").trim().toLowerCase();
      if (!TONS_IA_LOCAL.includes(tom)) {
        throw new InvalidParameterError(`Use: ${p}ia tom <${TONS_IA_LOCAL.join("|")}>`);
      }
      definirIaLocalGrupo(remoteJid, { tom });
      await sendSuccessReply(`🎭 Tom da IA local neste grupo: *${tom}*`);
      return;
    }

    throw new InvalidParameterError(
      `Use: ${p}ia on | ${p}ia off | ${p}ia modo <normal|sensual|provocador|misterio|festa|salvador|elas> | ${p}ia limpar | ${p}ia status | ${p}ia local on/off/status | ${p}ia tom <${TONS_IA_LOCAL.join("|")}>`
    );
  },
};
