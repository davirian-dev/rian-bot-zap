import { PREFIX } from "../../config.js";
import { buscarTime, getJogosNaData } from "../../utils/apiFootball.js";
import { getAgendaTimeESPN, hojeBR } from "../../utils/futebol.js";

function formatData(iso) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function amanhaBR() {
  const d = new Date(`${hojeBR()}T12:00:00-03:00`);
  d.setDate(d.getDate() + 1);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
}

export default {
  name: "proximojogo",
  description: "Próximo jogo de um time",
  commands: ["proximojogo", "proximapartida"],
  usage: `${PREFIX}proximojogo flamengo`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const nome = (fullArgs || "").trim();
    if (!nome) {
      return sendReply(`⚽ Usa: *${PREFIX}proximojogo nome do time*\nEx.: *${PREFIX}proximojogo flamengo*`);
    }

    // 1) API-Football identifica o time; plano grátis só libera hoje/amanhã.
    let time = null;
    try {
      time = await buscarTime(nome);
      if (time) {
        for (const date of [hojeBR(), amanhaBR()]) {
          const fixtures = await getJogosNaData(date).catch(() => []);
          const jogo = fixtures
            .filter(
              (f) =>
                (f.teams?.home?.id === time.id || f.teams?.away?.id === time.id) &&
                new Date(f.fixture?.date).getTime() >= Date.now() - 3 * 60 * 60 * 1000
            )
            .sort((a, b) => new Date(a.fixture.date) - new Date(b.fixture.date))[0];
          if (jogo) {
            const venue = [jogo.fixture?.venue?.name, jogo.fixture?.venue?.city].filter(Boolean).join(", ");
            const text =
              `⚽ *PRÓXIMO JOGO — ${time.name}*\n\n` +
              `🆚 ${jogo.teams.home.name} x ${jogo.teams.away.name}\n` +
              `📅 ${formatData(jogo.fixture.date)} (horário de Brasília)\n` +
              `🏆 ${jogo.league?.name || ""}${jogo.league?.round ? ` • ${jogo.league.round}` : ""}` +
              (venue ? `\n🏟️ ${venue}` : "");
            if (time.logo && sendImageFromURL) {
              try { return await sendImageFromURL(time.logo, text); } catch { /* texto abaixo */ }
            }
            return sendReply(text);
          }
        }
      }
    } catch (err) {
      if (err.code === "LIMITE") {
        return sendReply("⚽ Limite diário da fonte de futebol atingido. Tenta de novo amanhã.");
      }
      // Segue pra ESPN.
    }

    // 2) Agenda da ESPN (mesma fonte do !aovivo/!tabela).
    let agenda = null;
    try {
      agenda = await getAgendaTimeESPN(nome);
    } catch {
      agenda = null;
    }
    if (!agenda && !time) {
      return sendReply(`⚽ Não achei o time *${nome}*. Confere o nome e tenta de novo, ex.: *${PREFIX}proximojogo arsenal*`);
    }
    const nomeTime = agenda?.team || time?.name || nome;
    const proximo = agenda?.future?.[0];
    if (proximo) {
      const venue = [proximo.venue, proximo.city].filter(Boolean).join(", ");
      const text =
        `⚽ *PRÓXIMO JOGO — ${nomeTime}*\n\n` +
        `🆚 ${proximo.home} x ${proximo.away}\n` +
        `📅 ${formatData(proximo.date)} (horário de Brasília)\n` +
        `🏆 ${proximo.league}` +
        (venue ? `\n🏟️ ${venue}` : "");
      const logo = agenda.logo || time?.logo;
      if (logo && sendImageFromURL) {
        try { return await sendImageFromURL(logo, text); } catch { /* texto abaixo */ }
      }
      return sendReply(text);
    }

    const ultimo = agenda?.past?.[0];
    return sendReply(
      `⚽ *${nomeTime}* não tem próximo jogo na agenda agora (temporada encerrada ou tabela ainda não divulgada).` +
        (ultimo
          ? `\n\nÚltimo jogo: ${ultimo.home} ${ultimo.homeScore ?? "-"} x ${ultimo.awayScore ?? "-"} ${ultimo.away} (${formatData(ultimo.date)})`
          : "") +
        `\n\nPra ver os últimos resultados: *${PREFIX}ultimosjogos ${nome}*`
    );
  },
};
