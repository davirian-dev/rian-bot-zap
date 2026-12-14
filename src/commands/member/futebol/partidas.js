import { PREFIX } from "../../../config.js";
import { fetchScoreboard } from "../../../services/futebolApi.js";

export default {
  name: "partidas",
  module: "futebol",
  description: "Mostra os jogos do dia e placares ao vivo",
  commands: ["partidas", "jogoshoje", "placar"],
  usage: `${PREFIX}partidas [bra|lib|ucl|pl|laliga]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, sendWaitReply, sendReply, sendErrorReply }) => {
    const ligaArg = args[0] || "bra";
    await sendWaitReply("Buscando jogos atualizados...");

    try {
      const { league, matches } = await fetchScoreboard(ligaArg);
      if (!matches.length) {
        await sendReply(`⚽ Nenhum jogo encontrado hoje para *${league.name}*.`);
        return;
      }

      const lines = matches.slice(0, 15).map((m) => {
        const placar = m.state === "pre" ? "vs" : `${m.homeScore} x ${m.awayScore}`;
        const info = m.status || m.time || "Agendado";
        return `• *${m.home}* ${placar} *${m.away}*\n  🕒 ${info}`;
      });

      await sendReply(`⚽ *JOGOS — ${league.name.toUpperCase()}*\n\n${lines.join("\n\n")}`);
    } catch (err) {
      await sendErrorReply(`Não consegui buscar os jogos agora: ${err?.message || "erro na API"}`);
    }
  },
};
