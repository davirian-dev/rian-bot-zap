import axios from "axios";
import { PREFIX } from "../../../config.js";

export default {
  name: "jogos-gratis",
  module: "gamer",
  description: "Lista jogos grátis ativos no momento (Epic, Steam, PC)",
  commands: ["jogosgratis", "gratis", "freegames"],
  usage: `${PREFIX}jogosgratis`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ sendWaitReply, sendReply, sendErrorReply }) => {
    await sendWaitReply("Buscando jogos grátis ativos...");

    try {
      const { data } = await axios.get("https://www.gamerpower.com/api/giveaways?type=game", {
        timeout: 8000,
      });

      const list = Array.isArray(data) ? data.slice(0, 6) : [];
      if (!list.length) {
        await sendReply("🎮 Nenhum jogo grátis encontrado no momento.");
        return;
      }

      const lines = list.map((g, idx) => {
        const worth = g.worth && g.worth !== "N/A" ? ` (antes ${g.worth})` : "";
        return (
          `${idx + 1}. *${g.title}*${worth}\n` +
          `   🕹️ ${g.platforms || "PC"}\n` +
          `   🔗 ${g.open_giveaway_url || g.gamerpower_url}`
        );
      });

      await sendReply(`🎁 *JOGOS GRÁTIS ATIVOS*\n\n${lines.join("\n\n")}`);
    } catch (err) {
      await sendErrorReply(`Erro ao buscar jogos grátis: ${err?.message || "erro na API"}`);
    }
  },
};
