import { PREFIX } from "../../config.js";
import { loadLeveling, nivelDe } from "../../services/levelingService.js";
export default {
  name: "rank",
  description: "Top 10 XP do Club",
  commands: ["rank", "ranking-xp"],
  usage: `${PREFIX}rank`,
  handle: async ({ sendReply }) => {
    const d = loadLeveling();
    const top = Object.entries(d.users).sort((a, b) => b[1].xp - a[1].xp).slice(0, 10);
    if (!top.length) return sendReply("Ninguém tem XP ainda. Conversa no grupo!");
    const linhas = top.map(([id, u], i) => `${i + 1}. ${u.nome || "Membro"} — nível ${nivelDe(u.xp).nivel} (${u.xp} XP)`);
    await sendReply(`🏆 *Top XP do Club*\n\n${linhas.join("\n")}`);
  },
};
