import { PREFIX } from "../../config.js";
export default {
  name: "resultado",
  description: "Resultado da Mega-Sena mais recente",
  commands: ["resultado", "megasena", "loteria"],
  usage: `${PREFIX}resultado`,
  handle: async ({ sendReply, sendErrorReply }) => {
    try {
      const r = await fetch("https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena");
      const d = await r.json();
      await sendReply(`🎰 *Mega-Sena — concurso ${d.numero}*\n📅 ${d.dataApuracao}\n🔢 Dezenas: *${(d.listaDezenas || []).join(" - ")}*\n💰 Prêmio estimado próximo: R$ ${Number(d.valorEstimadoProximoConcurso || 0).toLocaleString("pt-BR")}`);
    } catch {
      await sendErrorReply("Não consegui buscar o resultado agora.");
    }
  },
};
