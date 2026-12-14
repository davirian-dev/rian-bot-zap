import { PREFIX } from "../../config.js";

const UA = "ClubCasalzaumBot/1.0 (WhatsApp community bot)";

async function fetchJson(url) {
  const r = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`Steam ${r.status}`);
  return r.json();
}

export default {
  name: "steam",
  description: "Busca jogo na Steam BR com preço, nota e jogadores online",
  commands: ["steam"],
  usage: `${PREFIX}steam elden ring`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return sendReply(`🎮 Usa: *${PREFIX}steam nome do jogo*\nEx.: *${PREFIX}steam elden ring*`);
    }

    let items;
    try {
      const data = await fetchJson(
        `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=portuguese&cc=BR`
      );
      items = data?.items || [];
    } catch {
      return sendReply("🎮 Não consegui buscar na Steam agora. Tenta de novo em instantes.");
    }
    if (!items.length) return sendReply(`🎮 Nenhum jogo encontrado na Steam pra *${query}*.`);

    const q = query.toLowerCase();
    const item =
      items.find((i) => i.name.toLowerCase() === q) ||
      items.find((i) => i.name.toLowerCase().startsWith(q)) ||
      items[0];

    const [detailsResult, playersResult] = await Promise.allSettled([
      fetchJson(`https://store.steampowered.com/api/appdetails?appids=${item.id}&cc=BR&l=portuguese`),
      fetchJson(
        `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${item.id}`
      ),
    ]);
    const info = detailsResult.status === "fulfilled" ? detailsResult.value?.[item.id]?.data : null;
    const players =
      playersResult.status === "fulfilled" ? playersResult.value?.response?.player_count : null;

    const price = info?.price_overview;
    const priceText = info?.is_free
      ? "🆓 Grátis"
      : price
        ? `💰 ${price.final_formatted}${price.discount_percent ? ` (-${price.discount_percent}%, era ${price.initial_formatted})` : ""}`
        : item.price
          ? `💰 R$ ${(item.price.final / 100).toFixed(2).replace(".", ",")}`
          : "💰 Preço a confirmar na loja";
    const genres = (info?.genres || []).map((g) => g.description).join(", ");
    const description = (info?.short_description || "").trim();
    const others = items
      .filter((i) => i.id !== item.id)
      .slice(0, 3)
      .map((i) => `• ${i.name}`)
      .join("\n");

    const text =
      `🎮 *${info?.name || item.name}*\n` +
      `${priceText}\n` +
      (info?.metacritic?.score ? `⭐ Metacritic ${info.metacritic.score}\n` : item.metascore ? `⭐ Metacritic ${item.metascore}\n` : "") +
      (players != null ? `👥 ${players.toLocaleString("pt-BR")} jogadores online agora\n` : "") +
      (info?.release_date?.date ? `📅 Lançamento: ${info.release_date.date}\n` : "") +
      (genres ? `🏷️ ${genres}\n` : "") +
      (description ? `\n📖 ${description.slice(0, 300)}${description.length > 300 ? "…" : ""}\n` : "") +
      `\n🔗 https://store.steampowered.com/app/${item.id}/` +
      (others ? `\n\n*Outros resultados:*\n${others}` : "");

    const image = info?.header_image || item.tiny_image;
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
