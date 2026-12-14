import { PREFIX } from "../../config.js";

async function fetchJson(url) {
  const r = await fetch(url, {
    headers: { "User-Agent": "ClubCasalzaumBot/1.0 (WhatsApp community bot)" },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

function entryName(entry) {
  return (
    entry.bundle?.name ||
    entry.brItems?.[0]?.name ||
    entry.tracks?.[0]?.title ||
    entry.instruments?.[0]?.name ||
    entry.cars?.[0]?.name ||
    entry.legoKits?.[0]?.name ||
    null
  );
}

export default {
  name: "fortnite",
  description: "Loja e novidades do Fortnite",
  commands: ["fortnite", "lojafortnite"],
  usage: `${PREFIX}fortnite`,
  handle: async ({ sendReply, sendImageFromURL }) => {
    let shop;
    let news;
    try {
      [shop, news] = await Promise.allSettled([
        fetchJson("https://fortnite-api.com/v2/shop"),
        fetchJson("https://fortnite-api.com/v2/news/br"),
      ]);
      if (shop.status !== "fulfilled") throw new Error("shop");
    } catch {
      return sendReply("🎮 Não consegui consultar a loja do Fortnite agora.");
    }

    const seen = new Set();
    const items = [];
    for (const entry of shop.value?.data?.entries || []) {
      const name = entryName(entry);
      if (!name || seen.has(name)) continue;
      seen.add(name);
      items.push({ name, price: entry.finalPrice, image: entry.newDisplayAsset?.renderImages?.[0]?.image });
    }
    items.sort((a, b) => (b.price || 0) - (a.price || 0));
    const top = items.slice(0, 10);
    const motd = news.status === "fulfilled" ? news.value?.data?.motds?.[0] : null;

    const text =
      `🎮 *LOJA DO FORTNITE HOJE*\n\n` +
      top.map((i) => `• ${i.name} — ${i.price?.toLocaleString("pt-BR")} V-Bucks`).join("\n") +
      (motd ? `\n\n📰 *${motd.title}*\n${motd.body}` : "") +
      `\n\n_Fonte: fortnite-api.com (não oficial)_`;

    const image = motd?.image || top.find((i) => i.image)?.image;
    if (image && sendImageFromURL) {
      try {
        return await sendImageFromURL(image, text);
      } catch {
        // Se a imagem falhar, manda só o texto.
      }
    }
    return sendReply(text);
  },
};
