import { PREFIX } from "../../config.js";
import {
  backendIaLocalConfigurado,
  chamarIaLocal,
  definirIaLocalGlobal,
  iaLocalHabilitadaGlobal,
} from "../../services/iaLocal.js";

/**
 * Teste interno da IA local (v2.3 + guardrails) — só dono, pasta owner
 * (uso e visibilidade travados). Uso no PV do bot:
 *   !ialocal <pergunta>  -> responde com o modelo local + travas
 *   !ialocal status      -> flag/backend
 *   !ialocal off         -> kill switch imediato (sem reiniciar)
 *   !ialocal on          -> religa o kill switch
 */
export default {
  name: "ialocal",
  description: "Teste interno da IA local (modelo próprio) — só dono",
  commands: ["ialocal", "ia-local"],
  usage: `${PREFIX}ialocal <pergunta|status|on|off>`,
  handle: async ({ args, remoteJid, sendReply, sendSuccessReply, sendWarningReply }) => {
    const texto = (args || []).join(" ").trim();
    const sub = texto.toLowerCase();

    if (!texto || sub === "status") {
      return sendReply(
        `🧠 *IA LOCAL — TESTE INTERNO*\n` +
        `• Flag: *${iaLocalHabilitadaGlobal() ? "LIGADA" : "DESLIGADA"}*\n` +
        `• Backend: *${backendIaLocalConfigurado() ? "configurado" : "sem backend"}*\n` +
        `• Escopo: só dono (PV) e grupo demo/teste marcado pelo dono\n\n` +
        `Teste: *${PREFIX}ialocal quanto custa o corte?*\n` +
        `Desligar rápido: *${PREFIX}ialocal off*`
      );
    }
    if (sub === "off" || sub === "desligar") {
      definirIaLocalGlobal(false);
      return sendSuccessReply("🧠 IA local desligada na hora (kill switch). Religa com !ialocal on.");
    }
    if (sub === "on" || sub === "ligar") {
      definirIaLocalGlobal(true);
      return sendSuccessReply(
        iaLocalHabilitadaGlobal()
          ? "🧠 IA local religada no escopo interno."
          : "🧠 Kill switch liberado, mas a flag do servidor segue desligada."
      );
    }

    try {
      const resposta = await chamarIaLocal({
        remoteJid,
        internoDono: true,
        sistema:
          "Você é o assistente do Rian Bot em teste interno no WhatsApp, em português do Brasil, direto e prestativo. Sem contexto de negócio/preço informado, nunca invente preço, horário ou comando: confirme com o dono ou aponte !menu.",
        usuario: texto,
        contexto: "",
        maxTokens: 400,
      });
      return sendReply(`🧠 *IA local (teste):*\n${resposta}`);
    } catch (error) {
      return sendWarningReply(`IA local indisponível agora: ${error.message}`);
    }
  },
};
