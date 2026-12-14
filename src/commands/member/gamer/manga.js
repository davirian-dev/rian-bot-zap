import { PREFIX } from "../../../config.js";
import { fetchTopMedia, searchMedia } from "../../../services/anilistApi.js";

export default {
  name: "manga",
  module: "gamer",
  description: "Busca informações de um mangá ou lista os mangás em alta",
  commands: ["manga", "topmanga"],
  usage: `${PREFIX}manga [nome do mangá]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, sendWaitReply, sendReply, sendImageFromURL, sendErrorReply }) => {
    const query = String(fullArgs || "").trim();
    await sendWaitReply(query ? `Buscando mangá "${query}"...` : "Buscando mangás em alta...");

    try {
      if (!query) {
        const top = await fetchTopMedia("MANGA", 5);
        if (!top.length) {
          await sendReply("📖 Nenhum mangá em alta encontrado agora.");
          return;
        }
        const lines = top.map((m, i) => {
          const nota = m.score ? `⭐ ${m.score}/100` : "⭐ N/A";
          const caps = m.chapters ? `${m.chapters} caps` : "Em publicação";
          return `${i + 1}. *${m.title}* (${nota} • ${caps})\n   🔗 ${m.siteUrl}`;
        });
        await sendReply(`📖 *TOP 5 MANGÁS EM ALTA*\n\n${lines.join("\n\n")}`);
        return;
      }

      const item = await searchMedia(query, "MANGA");
      if (!item) {
        await sendReply(`📖 Não encontrei nenhum mangá para *${query}*.`);
        return;
      }

      const caption =
        `📖 *${item.title}*` +
        (item.englishTitle && item.englishTitle !== item.title ? ` (${item.englishTitle})` : "") +
        `\n\n⭐ *Nota:* ${item.score ? `${item.score}/100` : "N/A"}` +
        `\n📚 *Capítulos:* ${item.chapters ?? "Em publicação"}` +
        (item.volumes ? ` (${item.volumes} vols)` : "") +
        `\n📌 *Status:* ${item.status}` +
        (item.year ? `\n📅 *Ano:* ${item.year}` : "") +
        (item.genres ? `\n🏷️ *Gêneros:* ${item.genres}` : "") +
        (item.description ? `\n\n📝 ${item.description}` : "") +
        (item.siteUrl ? `\n\n🔗 ${item.siteUrl}` : "");

      if (item.coverImage && sendImageFromURL) {
        try {
          await sendImageFromURL(item.coverImage, caption);
          return;
        } catch {
          // fallback para texto se a imagem falhar
        }
      }
      await sendReply(caption);
    } catch (err) {
      await sendErrorReply(`Erro ao buscar mangá: ${err?.message || "erro na API"}`);
    }
  },
};
