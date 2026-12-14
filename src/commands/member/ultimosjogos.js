import { PREFIX } from "../../config.js";
import { getAgendaTimeESPN } from "../../utils/futebol.js";

function formatData(iso) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
  });
}

export default {
  name: "ultimosjogos",
  description: "Últimos 5 resultados de um time",
  commands: ["ultimosjogos", "ultimosresultados"],
  usage: `${PREFIX}ultimosjogos flamengo`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const nome = (fullArgs || "").trim();
    if (!nome) {
      return sendReply(`⚽ Usa: *${PREFIX}ultimosjogos nome do time*\nEx.: *${PREFIX}ultimosjogos flamengo*`);
    }

    let agenda;
    try {
      agenda = await getAgendaTimeESPN(nome);
    } catch {
      return sendReply("⚽ Não consegui pegar os últimos jogos agora.");
    }
    if (!agenda || !agenda.past.length) {
      return sendReply(`⚽ Não achei resultados de *${nome}*. Confere o nome e tenta de novo.`);
    }

    const lines = agenda.past
      .slice(0, 5)
      .map((e) => `• ${formatData(e.date)} — ${e.home} ${e.homeScore ?? "-"} x ${e.awayScore ?? "-"} ${e.away}`);
    const text = `⚽ *ÚLTIMOS JOGOS — ${agenda.team}* (${agenda.league})\n\n${lines.join("\n")}`;
    if (agenda.logo && sendImageFromURL) {
      try { return await sendImageFromURL(agenda.logo, text); } catch { /* texto abaixo */ }
    }
    return sendReply(text);
  },
};
