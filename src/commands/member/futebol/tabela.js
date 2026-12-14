import { PREFIX } from "../../../config.js";
import { fetchStandings } from "../../../services/futebolApi.js";

export default {
  name: "tabela",
  module: "futebol",
  description: "Mostra a tabela de classificação do campeonato",
  commands: ["tabelafut", "brasileirao", "classificacao"],
  usage: `${PREFIX}brasileirao [bra|lib|ucl|pl|laliga]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, sendWaitReply, sendReply, sendErrorReply }) => {
    const ligaArg = args[0] || "bra";
    await sendWaitReply("Buscando tabela de classificação...");

    try {
      const { league, rows } = await fetchStandings(ligaArg);
      if (!rows.length) {
        await sendReply(`📊 Tabela indisponível no momento para *${league.name}*.`);
        return;
      }

      const lines = rows.map(
        (r) => `${String(r.rank).padStart(2, "0")}º *${r.team}* — ${r.points} pts (${r.played}J | ${r.wins}V | SG ${r.gd})`,
      );

      await sendReply(`🏆 *TABELA — ${league.name.toUpperCase()}*\n\n${lines.join("\n")}`);
    } catch (err) {
      await sendErrorReply(`Erro ao buscar tabela: ${err?.message || "erro na API"}`);
    }
  },
};
