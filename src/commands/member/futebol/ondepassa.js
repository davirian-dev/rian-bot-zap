import { PREFIX } from "../../../config.js";
import { fetchScoreboard, getBroadcastGuide } from "../../../services/futebolApi.js";

export default {
  name: "ondepassa",
  module: "futebol",
  description: "Mostra onde assistir os jogos do dia",
  commands: ["ondepassa", "transmissao"],
  usage: `${PREFIX}ondepassa [bra|lib|ucl|pl|laliga]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, sendWaitReply, sendReply, sendErrorReply }) => {
    const ligaArg = args[0] || "bra";
    await sendWaitReply("Consultando transmissões...");

    try {
      const { league, matches } = await fetchScoreboard(ligaArg);
      const lines = matches.slice(0, 12).map((m) => {
        const canais = m.broadcasts.length ? m.broadcasts.join(", ") : "Conferir grade local";
        return `• *${m.home}* x *${m.away}*\n  📺 ${canais} (${m.time || m.status})`;
      });

      const body = lines.length
        ? lines.join("\n\n")
        : `Nenhum jogo listado hoje para *${league.name}*.`;

      await sendReply(
        `📺 *ONDE PASSA — ${league.name.toUpperCase()}*\n\n${body}\n\n${getBroadcastGuide()}`,
      );
    } catch (err) {
      await sendErrorReply(`Erro ao consultar transmissões: ${err?.message || "erro na API"}`);
    }
  },
};
