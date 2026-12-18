import { PREFIX } from "../../config.js";
import { isBotOwner } from "../../middlewares/index.js";
import { lerLimites, salvarLimites, statusLimites, LIMITES_PADRAO } from "../../utils/rateLimit.js";

// !limites — controle do dono sobre o limite de uso de comandos.
// Só dono, fora dos menus públicos (fica no !menudono).

const CAMPOS = {
  geral: "geralCooldownSeg",
  consulta: "consultaMin",
  consultadia: "consultaDia",
  apertada: "apertadaMin",
  apertadadia: "apertadaDia",
};

export default {
  name: "limites",
  description: "Limite de uso de comandos (só dono)",
  commands: ["limites", "limite"],
  usage: `${PREFIX}limites [status|on|off|geral N|consulta N|consultadia N|apertada N|apertadadia N|grupo on|off|reset]`,
  handle: async ({ fullArgs, remoteJid, userLid, sendReply }) => {
    if (!isBotOwner({ userLid })) return; // silêncio discreto
    const partes = String(fullArgs || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    const [acao, valor] = partes;

    if (!acao || acao === "status") {
      const { cfg, global } = statusLimites();
      return sendReply(
        `🚦 *LIMITES DE USO* ${cfg.ativo ? "✅ ligados" : "❌ desligados"}\n\n` +
        `• Cooldown geral: *${cfg.geralCooldownSeg}s* entre comandos (admin: ÷3)\n` +
        `• Consulta API: *${cfg.consultaMin}/min* e *${cfg.consultaDia}/dia* por pessoa\n` +
        `• Cota apertada (checarlink/proximojogo): *${cfg.apertadaMin}/min* e *${cfg.apertadaDia}/dia* por pessoa\n` +
        `• IA/download: limites próprios mais duros (já existiam)\n` +
        `• Global hoje: ${global.join(" • ")}\n` +
        `• Grupos sem limite: ${cfg.gruposDesligados?.length || 0}\n` +
        `• Tu (dono) e moderação: nunca bloqueados\n\n` +
        `Ajustar: *${PREFIX}limites geral 5* • *consulta 15* • *consultadia 150* • *apertada 3* • *grupo off* • *off/on* • *reset*`
      );
    }

    if (acao === "on" || acao === "off") {
      salvarLimites({ ativo: acao === "on" });
      return sendReply(`🚦 Limites ${acao === "on" ? "ligados ✅" : "desligados ❌"}.`);
    }

    if (acao === "reset") {
      salvarLimites({ ...LIMITES_PADRAO, gruposDesligados: lerLimites().gruposDesligados || [] });
      return sendReply("🚦 Limites de volta ao padrão seguro.");
    }

    if (acao === "grupo" && (valor === "on" || valor === "off")) {
      if (!remoteJid?.endsWith("@g.us")) return sendReply("🚦 Isso só funciona dentro de um grupo.");
      const cfg = lerLimites();
      const lista = new Set(cfg.gruposDesligados || []);
      if (valor === "off") lista.add(remoteJid); else lista.delete(remoteJid);
      salvarLimites({ gruposDesligados: [...lista] });
      return sendReply(valor === "off"
        ? "🚦 Limites desligados neste grupo (cota global continua valendo)."
        : "🚦 Limites ligados neste grupo.");
    }

    const campo = CAMPOS[acao];
    const numero = Number(valor);
    if (campo && Number.isFinite(numero) && numero >= 0 && numero <= 10000) {
      salvarLimites({ [campo]: numero });
      return sendReply(`🚦 *${acao}* agora é *${numero}*. Vale na hora, sem reiniciar.`);
    }

    return sendReply(`🚦 Uso: *${PREFIX}limites status* • *geral 5* • *consulta 15* • *consultadia 150* • *apertada 3* • *apertadadia 30* • *grupo off/on* • *off/on* • *reset*`);
  },
};
