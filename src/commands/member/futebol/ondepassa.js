import { PREFIX } from "../../../config.js";
import {
  LIGAS,
  dataBRDe,
  extrairTransmissao,
  getAgendaTimeESPN,
  getProximaRodada,
  getScoreboard,
} from "../../../utils/futebol.js";
import { getPrefix } from "../../../utils/database.js";

function formatQuando(iso) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function textoTransmissao(transmissao) {
  if (!transmissao) return "📺 Canal de transmissão não consta na fonte (ESPN).";
  if (transmissao.br?.length) {
    return `📺 Onde passa: *${transmissao.br.map((x) => x.nome).join(", ")}*`;
  }
  if (transmissao.outros?.length) {
    return `📺 Canal no Brasil não consta na fonte (a ESPN só lista transmissão de fora: ${transmissao.outros.map((x) => x.nome).join(", ")}).`;
  }
  return "📺 Canal de transmissão não consta na fonte (ESPN).";
}

export default {
  name: "ondepassa",
  module: "futebol",
  description: "Onde passa o próximo jogo (time ou liga), com canal da fonte quando consta",
  commands: ["ondepassa"],
  usage: `${PREFIX}ondepassa [time|liga]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, remoteJid, sendReply }) => {
    const p = getPrefix(remoteJid);
    const arg = (fullArgs || "").trim();
    const ligaKey = arg.toLowerCase().replace(/\s+/g, "");

    try {
      // Sem argumento ou nome de liga: próximos jogos da liga + transmissão.
      if (!arg || LIGAS[ligaKey]) {
        const key = LIGAS[ligaKey] ? ligaKey : "brasileirao";
        const liga = LIGAS[key];
        const rodada = await getProximaRodada(liga.slug, { dias: 21, janelaDias: 1, maxJogos: 8 });
        if (!rodada?.jogos?.length) {
          await sendReply(
            `📺 *${liga.nome}* sem jogo próximo na agenda (temporada encerrada ou tabela não divulgada).\n` +
              `Tenta outra liga (${Object.keys(LIGAS).join(", ")}) ou um time: *${p}ondepassa arsenal*`
          );
          return;
        }
        const linhas = rodada.jogos.map((j) => {
          const t = textoTransmissao(j.transmissao);
          return `• *${j.home} x ${j.away}* — ${formatQuando(j.date)}\n  ${t}`;
        });
        await sendReply(`📺 *ONDE PASSA — ${liga.nome}*\n\n${linhas.join("\n")}`);
        return;
      }

      // Nome de time: amarra no próximo jogo dele.
      const agenda = await getAgendaTimeESPN(arg).catch(() => null);
      if (!agenda) {
        await sendReply(
          `⚽ Não achei *${arg}*. Usa um time (ex.: *${p}ondepassa flamengo*) ou uma liga (${Object.keys(LIGAS).join(", ")}).`
        );
        return;
      }
      const proximo = (agenda.future || []).find(
        (e) => new Date(e.date).getTime() >= Date.now() - 3.5 * 60 * 60 * 1000
      );
      if (!proximo) {
        await sendReply(
          `📺 *${agenda.team}* não tem próximo jogo na agenda agora (temporada encerrada ou tabela não divulgada), então não há canal pra mostrar.`
        );
        return;
      }
      // A agenda do time nem sempre traz transmissão: completa pelo
      // scoreboard do dia do jogo (mesma fonte, sem inventar canal).
      let transmissao = proximo.transmissao;
      if (!transmissao?.br?.length && !transmissao?.outros?.length && agenda.slug) {
        const events = await getScoreboard(agenda.slug, dataBRDe(proximo.date)).catch(() => []);
        const raw =
          events.find((e) => String(e.id) === String(proximo.eventId)) ||
          events.find((e) =>
            (e.competitions?.[0]?.competitors || []).some(
              (c) => String(c.team?.id) === String(agenda.teamId)
            )
          );
        if (raw) transmissao = extrairTransmissao(raw);
      }
      await sendReply(
        `📺 *ONDE PASSA — ${agenda.team}*\n\n` +
          `🆚 *${proximo.home} x ${proximo.away}*\n` +
          `📅 ${formatQuando(proximo.date)} (Brasília)\n` +
          `🏆 ${proximo.league || agenda.league}\n` +
          `${textoTransmissao(transmissao)}`
      );
    } catch {
      await sendReply("📺 Não consegui pegar a transmissão agora. Tenta de novo em instantes.");
    }
  },
};
