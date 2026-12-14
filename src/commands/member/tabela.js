import { PREFIX } from "../../config.js";
import { LIGAS, getStandings } from "../../utils/futebol.js";

const ALIASES = {
  brasileiro: "brasileirao",
  "serie-a": "brasileirao",
  "serie-b": "serieb",
  inglaterra: "premier",
  espanha: "laliga",
  italia: "seriea",
  alemanha: "bundesliga",
  franca: "ligue1",
  "liga-portugal": "portugal",
  "champions-league": "champions",
};

export default {
  name: "tabela",
  description: "Classificação do Brasileirão e ligas europeias",
  commands: ["tabela", "classificacao"],
  usage: `${PREFIX}tabela ou ${PREFIX}tabela premier`,
  handle: async ({ fullArgs, sendReply }) => {
    const raw = (fullArgs || "").trim().toLowerCase().replace(/\s+/g, "-") || "brasileirao";
    const key = ALIASES[raw] || raw;
    const liga = LIGAS[key];
    if (!liga) {
      return sendReply(
        `⚽ Liga não reconhecida. Opções: ${Object.keys(LIGAS).join(", ")}\nEx.: *${PREFIX}tabela premier*`
      );
    }
    let entries, season;
    try {
      ({ entries, season } = await getStandings(liga.slug));
    } catch {
      return sendReply("⚽ Não consegui pegar a tabela agora.");
    }
    if (!entries.length) return sendReply(`⚽ Tabela da ${liga.nome} indisponível no momento.`);

    const lines = entries.map((e) => {
      const zone =
        key === "brasileirao" && e.rank <= 4
          ? "🟢"
          : key === "brasileirao" && e.rank > entries.length - 4
            ? "🔴"
            : "▢";
      return `${zone} ${e.rank}º ${e.team} — *${e.points} pts* (${e.played}J ${e.wins}V ${e.ties}E ${e.losses}D, SG ${e.diff})`;
    });
    return sendReply(`⚽ *TABELA — ${liga.nome.toUpperCase()}*${season ? ` (temporada ${season})` : ""}\n\n${lines.join("\n")}`);
  },
};
