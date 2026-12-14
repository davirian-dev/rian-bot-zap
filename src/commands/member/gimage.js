import { PREFIX } from "../../config.js";

async function searchImages(query) {
  const url =
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}` +
    `&page_size=12&mature=false&filter_dead=false`;
  const r = await fetch(url, {
    headers: { "User-Agent": "ClubCasalzaumBot/1.0 (WhatsApp community bot)" },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`Openverse ${r.status}`);
  const data = await r.json();
  return (data?.results || []).filter(
    (img) => img?.url && !img.mature && /\.(jpe?g|png|webp)(\?|$)/i.test(img.url)
  );
}

export default {
  name: "gimage",
  description: "Busca uma imagem do tema e manda no chat",
  commands: ["gimage", "imagem"],
  usage: `${PREFIX}gimage naruto`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return sendReply(`🖼️ Usa: *${PREFIX}gimage tema*\nEx.: *${PREFIX}gimage naruto*`);
    }

    let images;
    try {
      images = await searchImages(query);
    } catch {
      return sendReply("🖼️ Não consegui buscar imagem agora. Tenta de novo em instantes.");
    }
    if (!images.length) {
      return sendReply(`🖼️ Nenhuma imagem encontrada pra *${query}*. Tenta outro tema.`);
    }

    // Varia entre os primeiros resultados pra não repetir sempre a mesma foto.
    const pool = images.slice(0, 8);
    const image = pool[Math.floor(Math.random() * pool.length)];
    const title = (image.title || query).replace(/\s+/g, " ").trim().slice(0, 120);
    const caption =
      `🖼️ *${title}*` +
      (image.creator ? `\n📸 ${image.creator}` : "") +
      (image.foreign_landing_url ? `\n🔗 ${image.foreign_landing_url}` : "");

    if (sendImageFromURL) {
      try {
        return await sendImageFromURL(image.url, caption);
      } catch {
        // Se o envio da imagem falhar, manda o link.
      }
    }
    return sendReply(`${caption}\n\n${image.url}`);
  },
};
