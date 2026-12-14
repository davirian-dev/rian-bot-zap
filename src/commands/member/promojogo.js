import { PREFIX } from "../../config.js";
import { getCheapSharkDeals, getUsdBrl, formatBrl } from "../../utils/gamerDeals.js";

export default {
  name: "promojogo",
  description: "Promoções de jogos de PC (CheapShark)",
  commands: ["promojogo", "promogame", "ofertagame"],
  usage: `${PREFIX}promojogo ou ${PREFIX}promojogo elden ring`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim();
    let deals;
    let usd;
    try {
      [deals, usd] = await Promise.all([getCheapSharkDeals(query), getUsdBrl()]);
    } catch {
      return sendReply("🎮 Não consegui buscar promoções agora. Tenta de novo em instantes.");
    }
    if (!deals.length) {
      return sendReply(
        query
          ? `🎮 Nenhuma promoção encontrada pra *${query}*.`
          : "🎮 Nenhuma promoção boa no momento."
      );
    }

    const top = deals.slice(0, 6);
    const lines = top.map((d, i) => {
      const brl = usd ? ` (~${formatBrl(d.salePrice * usd)})` : "";
      const meta = d.metacritic ? ` • ⭐ Metacritic ${d.metacritic}` : "";
      return (
        `${i + 1}. *${d.title}* — ${d.store}\n` +
        `💸 US$ ${d.salePrice.toFixed(2)}${brl} ~~US$ ${d.normalPrice.toFixed(2)}~~ (-${Math.round(d.savings)}%)${meta}\n` +
        `🔗 ${d.url}`
      );
    });
    const text =
      `🎮 *${query ? `PROMOÇÕES: ${query.toUpperCase()}` : "TOP PROMOÇÕES DE JOGOS PC"}*\n\n` +
      lines.join("\n\n") +
      (usd ? `\n\n💱 Valor em R$ aproximado (US$ 1 = ${formatBrl(usd)}), preço final é o da loja.` : "");

    const image = top[0]?.thumb;
    if (image && sendImageFromURL) {
      try {
        return await sendImageFromURL(image, text);
      } catch {
        // Se a capa falhar, manda só o texto.
      }
    }
    return sendReply(text);
  },
};
