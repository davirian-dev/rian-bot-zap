import axios from "axios";
import { PREFIX } from "../../../config.js";

export default {
  name: "promo-gamer",
  module: "gamer",
  description: "Busca promoções e descontos de jogos no PC",
  commands: ["promogamer", "ofertas", "steamdeals"],
  usage: `${PREFIX}promogamer [nome do jogo]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, sendWaitReply, sendReply, sendErrorReply }) => {
    const query = String(fullArgs || "").trim();
    await sendWaitReply(query ? `Buscando ofertas para "${query}"...` : "Buscando maiores descontos...");

    try {
      const base = "https://www.cheapshark.com/api/1.0/deals?pageSize=6&sortBy=Savings";
      const url = query ? `${base}&title=${encodeURIComponent(query)}` : base;
      const { data } = await axios.get(url, {
        timeout: 8000,
        headers: { "User-Agent": "RianBotZap/1.0 (+https://bot.davirian.live)" },
      });

      const deals = Array.isArray(data) ? data : [];
      if (!deals.length) {
        await sendReply(`🏷️ Nenhuma oferta encontrada${query ? ` para *${query}*` : ""}.`);
        return;
      }

      const lines = deals.map((d, idx) => {
        const off = Math.round(Number(d.savings || 0));
        return (
          `${idx + 1}. *${d.title}* (-${off}%)\n` +
          `   💵 $${d.salePrice} (era $${d.normalPrice})\n` +
          `   🔗 https://www.cheapshark.com/redirect?dealID=${d.dealID}`
        );
      });

      await sendReply(
        `🏷️ *OFERTAS GAMER${query ? ` — ${query.toUpperCase()}` : ""}*\n\n${lines.join("\n\n")}`,
      );
    } catch (err) {
      await sendErrorReply(`Erro ao buscar ofertas: ${err?.message || "erro na API"}`);
    }
  },
};
