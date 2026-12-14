import { PREFIX } from "../../../config.js";
import {
  cadastrarAlerta,
  obterAlerta,
  removerAlerta,
} from "../../../services/alertaJogoService.js";
import { getAgendaTimeESPN } from "../../../utils/futebol.js";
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

export default {
  name: "alerta-jogo",
  module: "futebol",
  description: "Alerta no PV ~1h antes do jogo do seu time, no gol e no fim",
  commands: ["alerta", "alertajogo"],
  usage: `${PREFIX}alerta time flamengo | ${PREFIX}alerta status | ${PREFIX}alerta off`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, fullArgs, remoteJid, userLid, pushName, sendReply, sendSuccessReply }) => {
    const p = getPrefix(remoteJid);
    const userId = String(userLid || "").replace(/\D/g, "");
    const sub = String(args[0] || "").toLowerCase();

    if (!sub || sub === "status") {
      const atual = obterAlerta(userId);
      if (!atual?.ativo) {
        await sendReply(
          `🔔 *ALERTA DE JOGO*\n\nVocê não tem alerta ligado.\n` +
            `Cadastre seu time: *${p}alerta time flamengo*\n` +
            `Eu aviso no seu PV ~1h antes do jogo, no gol e no fim (7h–23h, máx. 8 avisos/dia).`
        );
        return;
      }
      const proximo = atual.proximoJogo;
      await sendReply(
        `🔔 *ALERTA LIGADO:* *${atual.time}*${atual.liga ? ` (${atual.liga})` : ""}\n` +
          (proximo
            ? `Próximo jogo: *${proximo.home} x ${proximo.away}* — ${formatQuando(proximo.date)}\n`
            : "Próximo jogo ainda não consta na agenda.\n") +
          `Avisos no seu PV ~1h antes, no gol e no fim.\n` +
          `Trocar de time: *${p}alerta time <nome>* • Desligar: *${p}alerta off*`
      );
      return;
    }

    if (sub === "off" || sub === "desligar" || sub === "parar") {
      const removido = removerAlerta(userId);
      await sendSuccessReply(
        removido
          ? "🔕 Alerta de jogo desligado. Você não recebe mais avisos."
          : "🔕 Você já não tinha alerta ligado."
      );
      return;
    }

    const nomeTime = (sub === "time" ? fullArgs.replace(/^time\s+/i, "") : fullArgs).trim();
    if (!nomeTime) {
      await sendReply(`🔔 Usa: *${p}alerta time nome do time*\nEx.: *${p}alerta time flamengo*`);
      return;
    }

    let agenda = null;
    try {
      agenda = await getAgendaTimeESPN(nomeTime);
    } catch {
      agenda = null;
    }
    if (!agenda) {
      await sendReply(
        `⚽ Não achei o time *${nomeTime}* nas ligas que acompanho. Confere o nome, ex.: *${p}alerta time arsenal*`
      );
      return;
    }

    const proximoRaw = (agenda.future || []).find(
      (e) => new Date(e.date).getTime() >= Date.now() - 3.5 * 60 * 60 * 1000
    );
    const userJid = String(userLid).includes("@")
      ? String(userLid)
      : `${userId}@s.whatsapp.net`;
    cadastrarAlerta(userId, {
      userJid,
      nome: pushName || "",
      time: agenda.team,
      teamId: agenda.teamId,
      slug: agenda.slug,
      liga: agenda.league,
      origemJid: remoteJid?.endsWith("@g.us") ? remoteJid : null,
      proximoJogo: proximoRaw
        ? {
            eventId: proximoRaw.eventId || "",
            date: proximoRaw.date,
            home: proximoRaw.home,
            away: proximoRaw.away,
            league: proximoRaw.league || agenda.league,
            slug: agenda.slug,
          }
        : null,
    });

    await sendSuccessReply(
      `🔔 *Alerta ligado pro ${agenda.team}!*\n` +
        (proximoRaw
          ? `Próximo jogo: *${proximoRaw.home} x ${proximoRaw.away}* — ${formatQuando(proximoRaw.date)} (Brasília)\n`
          : "Próximo jogo ainda não consta na agenda; aviso quando aparecer.\n") +
        `Te chamo no PV ~1h antes, no gol e no fim (7h–23h).\n` +
        `Status: *${p}alerta status* • Desligar: *${p}alerta off*`
    );
  },
};
