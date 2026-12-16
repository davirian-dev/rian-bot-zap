import { PREFIX } from "../../config.js";
import { loadLeveling, nivelDe } from "../../services/levelingService.js";
import { ehGrupoFutGamer, formatarRankingFutGamer, rankingFutGamer } from "../../services/futgamer.js";
export default {
  name: "rank",
  description: "Ranking de XP (Club) / ranking hoje-semana-geral (FutGamer)",
  commands: ["rank", "ranking-xp"],
  usage: `${PREFIX}rank`,
  handle: async ({ args, remoteJid, sendReply }) => {
    if (ehGrupoFutGamer(remoteJid)) {
      const periodo = ["hoje", "semana", "geral"].includes((args[0] || "").toLowerCase())
        ? args[0].toLowerCase()
        : null;
      if (!periodo) return sendReply(formatarRankingFutGamer());
      const top = rankingFutGamer(periodo, { limite: 10 });
      if (!top.length) return sendReply("🎮 Ninguém pontuou na FutGamer ainda. Conversa nas salas!");
      const titulo = { hoje: "hoje", semana: "da semana", geral: "geral" }[periodo];
      const linhas = top.map(
        (item, i) => `${i + 1}. *${item.nick}* — ${item.mensagens} msg • ${item.patente} • nível ${item.nivel} (${item.xp} XP)`,
      );
      return sendReply(`🏆 *Ranking FutGamer ${titulo}*\n\n${linhas.join("\n")}`);
    }
    const d = loadLeveling();
    const top = Object.entries(d.users).sort((a, b) => b[1].xp - a[1].xp).slice(0, 10);
    if (!top.length) return sendReply("Ninguém tem XP ainda. Conversa no grupo!");
    const linhas = top.map(([id, u], i) => `${i + 1}. ${u.nome || "Membro"} — nível ${nivelDe(u.xp).nivel} (${u.xp} XP)`);
    await sendReply(`🏆 *Top XP do Club*\n\n${linhas.join("\n")}`);
  },
};
