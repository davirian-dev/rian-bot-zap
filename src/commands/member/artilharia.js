import { PREFIX } from "../../config.js";
import { getArtilharia, LIGAS_API_FOOTBALL, TEMPORADA_FREE } from "../../utils/apiFootball.js";

function normalize(text) {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export default {
  name: "artilharia",
  description: "Artilharia do campeonato (top 10 goleadores)",
  commands: ["artilharia", "goleadores"],
  usage: `${PREFIX}artilharia [liga]`,
  handle: async ({ fullArgs, sendReply }) => {
    const query = normalize(fullArgs) || "brasileirao";
    const liga = LIGAS_API_FOOTBALL[query];
    if (!liga) {
      return sendReply(
        `⚽ Liga não encontrada. Usa: *${PREFIX}artilharia* (Brasileirão), *${PREFIX}artilharia premier*, *laliga*, *italia*, *bundesliga*, *ligue1*, *champions* ou *libertadores*.`
      );
    }

    let artilheiros;
    try {
      artilheiros = await getArtilharia(liga.id);
    } catch (err) {
      if (err.code === "LIMITE") {
        return sendReply("⚽ Limite diário da fonte de futebol atingido. Tenta de novo amanhã.");
      }
      return sendReply("⚽ Não consegui pegar a artilharia agora.");
    }
    if (!artilheiros.length) {
      return sendReply(`⚽ Sem dados de artilharia pra *${liga.nome}* agora.`);
    }

    const lines = artilheiros.map((a, i) => {
      const medal = ["🥇", "🥈", "🥉"][i] || `${i + 1}.`;
      const assist = a.assistencias ? ` • ${a.assistencias} assist.` : "";
      return `${medal} *${a.jogador}* (${a.time}) — ${a.gols} gol(s)${assist}`;
    });
    return sendReply(
      `⚽ *ARTILHARIA — ${liga.nome}* (temporada ${TEMPORADA_FREE})\n\n${lines.join("\n")}\n\n_(temporada mais recente que o plano grátis da fonte libera)_`
    );
  },
};
