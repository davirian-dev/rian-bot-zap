import { PREFIX } from "../../config.js";
import { getEpicFreeGames, formatDateTimePt } from "../../utils/gamerDeals.js";

export default {
  name: "epicgratis",
  description: "Jogos grátis da semana na Epic Games Store",
  commands: ["epicgratis", "epic", "jogogratis"],
  usage: `${PREFIX}epicgratis`,
  handle: async ({ sendReply, sendImageFromURL }) => {
    let games;
    try {
      games = await getEpicFreeGames();
    } catch {
      return sendReply("🎮 Não consegui consultar a Epic agora. Tenta de novo em instantes.");
    }
    if (!games.current.length && !games.upcoming.length) {
      return sendReply("🎮 Nenhum jogo grátis na Epic no momento.");
    }

    const lines = games.current.map(
      (g) => `🎁 *${g.title}*\n⏰ Grátis até ${formatDateTimePt(g.end)}\n🔗 ${g.url}`
    );
    const next = games.upcoming.length
      ? `\n\n🔜 *Em breve:* ${games.upcoming.map((g) => `${g.title} (a partir de ${formatDateTimePt(g.start)})`).join(", ")}`
      : "";
    const text =
      `🎮 *GRÁTIS NA EPIC GAMES*\n\n` +
      (lines.length ? lines.join("\n\n") : "Nenhum jogo grátis ativo agora.") +
      next +
      `\n\n⚠️ Resgata na tua conta pra ficar pra sempre, mesmo depois que a promoção acabar.`;

    const image = games.current[0]?.image;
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
