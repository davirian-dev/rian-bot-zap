import { PREFIX } from "../../config.js";
import { getScoreboard, formatEvent, hojeBR } from "../../utils/futebol.js";

export default {
  name: "aovivo",
  description: "Jogos de futebol ao vivo com placar",
  commands: ["aovivo", "livefutebol"],
  usage: `${PREFIX}aovivo`,
  handle: async ({ sendReply }) => {
    let events;
    try {
      events = await getScoreboard("all", hojeBR());
    } catch {
      return sendReply("⚽ Não consegui pegar os jogos ao vivo agora.");
    }
    const live = events.filter((e) => e.status?.type?.state === "in");
    if (live.length) {
      return sendReply(
        `⚽ *AO VIVO AGORA* (${live.length})\n\n${live.slice(0, 15).map(formatEvent).join("\n")}`
      );
    }
    const upcoming = events
      .filter((e) => e.status?.type?.state === "pre")
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .slice(0, 8);
    return sendReply(
      `⚽ Nenhum jogo ao vivo agora.` +
        (upcoming.length
          ? `\n\n*Próximos de hoje:*\n${upcoming.map(formatEvent).join("\n")}\n\nPra agenda completa: *${PREFIX}jogoshoje*`
          : "")
    );
  },
};
