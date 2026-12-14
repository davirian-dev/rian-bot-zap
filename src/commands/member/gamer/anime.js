import { PREFIX } from "../../../config.js";
import { fetchTopMedia, searchMedia } from "../../../services/anilistApi.js";

export default {
  name: "anime",
  module: "gamer",
  description: "Busca informações de um anime ou lista os animes em alta",
  commands: ["anime", "topanime"],
  usage: `${PREFIX}anime [nome do anime]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, sendWaitReply, sendReply, sendImageFromURL, sendErrorReply }) => {
    const query = String(fullArgs || "").trim();
    await sendWaitReply(query ? `Buscando anime "${query}"...` : "Buscando animes em alta...");

    try {
      if (!query) {
        const top = await fetchTopMedia("ANIME", 5);
        if (!top.length) {
          await sendReply("🎌 Nenhum anime em alta encontrado agora.");
          return;
        }
        const lines = top.map((a, i) => {
          const nota = a.score ? `⭐ ${a.score}/100` : "⭐ N/A";
          const eps = a.episodes ? `${a.episodes} eps` : "Em andamento";
          return `${i + 1}. *${a.title}* (${nota} • ${eps})\n   🔗 ${a.siteUrl}`;
        });
        await sendReply(`🎌 *TOP 5 ANIMES EM ALTA*\n\n${lines.join("\n\n")}`);
        return;
      }

      const item = await searchMedia(query, "ANIME");
      if (!item) {
        await sendReply(`🎌 Não encontrei nenhum anime para *${query}*.`);
        return;
      }

      const caption =
        `🎌 *${item.title}*` +
        (item.englishTitle && item.englishTitle !== item.title ? ` (${item.englishTitle})` : "") +
        `\n\n⭐ *Nota:* ${item.score ? `${item.score}/100` : "N/A"}` +
        `\n📺 *Episódios:* ${item.episodes ?? "Em andamento"}` +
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
      await sendErrorReply(`Erro ao buscar anime: ${err?.message || "erro na API"}`);
    }
  },
};
