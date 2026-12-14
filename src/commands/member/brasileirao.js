import { PREFIX } from "../../config.js";
import { getScoreboard, hojeBR } from "../../utils/futebol.js";

// Jogos do Brasileirão sempre datados: hoje, ou a próxima rodada;
// sem jogo futuro, mostra a última rodada rotulada com a data (nunca
// apresenta jogo velho como se fosse de agora).
function linhaEvento(e) {
  const comp = e.competitions?.[0];
  const [home, away] = comp?.competitors || [];
  const state = e.status?.type?.state;
  const quando = new Date(e.date).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const nome = (c) => c?.team?.shortDisplayName || c?.team?.displayName || "?";
  const placar =
    state === "pre" ? "x" : `${home?.score ?? 0} x ${away?.score ?? 0}`;
  const vivo = state === "in" ? ` 🔴 ${e.status?.displayClock || "ao vivo"}` : "";
  return `• ${nome(home)} ${placar} ${nome(away)} — ${quando}${vivo}`;
}

function dataBR(offsetDias) {
  const d = new Date(Date.now() + offsetDias * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
}

export default {
  name: "brasileirao",
  description: "Jogos do Brasileirão (hoje ou próxima rodada)",
  commands: ["brasileirao", "futebol", "partidas", "ondepassa"],
  usage: `${PREFIX}brasileirao`,
  handle: async ({ sendReply }) => {
    try {
      const hoje = await getScoreboard("bra.1", hojeBR());
      if (hoje.length) {
        return sendReply(
          `⚽ *BRASILEIRÃO — JOGOS DE HOJE*\n\n${hoje.slice(0, 10).map(linhaEvento).join("\n")}`
        );
      }
      // Próxima rodada: varre os próximos 21 dias.
      for (let i = 1; i <= 21; i++) {
        const events = await getScoreboard("bra.1", dataBR(i)).catch(() => []);
        if (events.length) {
          const dia = new Date(events[0].date).toLocaleDateString("pt-BR", {
            timeZone: "America/Sao_Paulo",
            weekday: "long",
            day: "2-digit",
            month: "2-digit",
          });
          return sendReply(
            `⚽ *BRASILEIRÃO — PRÓXIMOS JOGOS* (${dia})\n\n${events.slice(0, 10).map(linhaEvento).join("\n")}`
          );
        }
      }
      // Temporada encerrada: última rodada, rotulada com a data real.
      const ultimos = await getScoreboard("bra.1");
      if (ultimos.length) {
        const dia = new Date(ultimos[0].date).toLocaleDateString("pt-BR", {
          timeZone: "America/Sao_Paulo",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
        return sendReply(
          `⚽ *BRASILEIRÃO* — sem jogos hoje nem nas próximas semanas (temporada encerrada ou tabela não divulgada).\n\n*Última rodada (${dia}):*\n${ultimos.slice(0, 10).map(linhaEvento).join("\n")}\n\nClassificação: *${PREFIX}tabela* • Artilharia: *${PREFIX}artilharia*`
        );
      }
      return sendReply("⚽ Sem jogos do Brasileirão na agenda agora.");
    } catch {
      return sendReply("⚽ Não consegui pegar os jogos agora.");
    }
  },
};
