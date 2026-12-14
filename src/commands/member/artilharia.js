import { PREFIX } from "../../config.js";
import { LIGAS, getArtilhariaESPN } from "../../utils/futebol.js";

// Artilharia da temporada corrente via ESPN (nada de temporada velha).
const ALIASES = {
  brasil: "brasileirao",
  brasileiro: "brasileirao",
  "serie-a": "brasileirao",
  "serie-b": "serieb",
  inglaterra: "premier",
  espanha: "laliga",
  italia: "seriea",
  alemanha: "bundesliga",
  franca: "ligue1",
  "champions-league": "champions",
};

const OPCOES = "brasileirao, serieb, premier, laliga, italia, bundesliga, ligue1, portugal, champions, libertadores";

export default {
  name: "artilharia",
  description: "Artilharia da temporada atual (top 10 goleadores + assistências)",
  commands: ["artilharia", "goleadores"],
  usage: `${PREFIX}artilharia [liga]`,
  handle: async ({ fullArgs, sendReply }) => {
    const raw =
      (fullArgs || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, "-") || "brasileirao";
    const key = ALIASES[raw] || raw;
    const liga = LIGAS[key];
    if (!liga) {
      return sendReply(
        `⚽ Liga não encontrada. Usa: *${PREFIX}artilharia* (Brasileirão) ou uma destas: ${OPCOES}.`
      );
    }

    let dados;
    try {
      dados = await getArtilhariaESPN(liga.slug);
    } catch {
      return sendReply("⚽ Não consegui pegar a artilharia agora. Tenta de novo em instantes.");
    }
    if (!dados.artilheiros.length) {
      return sendReply(
        `⚽ A fonte ainda não tem artilharia da temporada atual pra *${liga.nome}*. Tenta outra liga: ${OPCOES}.`
      );
    }

    const medal = (i) => ["🥇", "🥈", "🥉"][i] || `${i + 1}.`;
    const linha = (a, i, rotulo) =>
      `${medal(i)} *${a.jogador}*${a.time ? ` (${a.time})` : ""} — ${a.total} ${rotulo}${a.jogos ? ` em ${a.jogos} jogo(s)` : ""}`;

    let text =
      `⚽ *ARTILHARIA — ${liga.nome}*${dados.season ? ` (temporada ${dados.season})` : ""}\n\n` +
      dados.artilheiros.map((a, i) => linha(a, i, "gol(s)")).join("\n");
    if (dados.assistencias.length) {
      text +=
        `\n\n🎯 *Assistências*\n` +
        dados.assistencias.map((a, i) => linha(a, i, "assist.")).join("\n");
    }
    return sendReply(text);
  },
};
