/**
 * Comando: !queridometro [qtd | @membros]
 * Dispara o Queridômetro +18 no grupo e marca os membros mais ativos
 * em mensagens separadas (com delay anti-ban) para reação com emojis.
 */

import { BOT_LID, PREFIX } from "../../config.js";
import { lerAtividadeMembros } from "../../services/groupActivityTracker.js";
import { onlyNumbers } from "../../utils/index.js";
import { errorLog, infoLog } from "../../utils/logger.js";

const activeRuns = new Set();
const DEFAULT_LIMIT = 12;
const MIN_LIMIT = 3;
const MAX_LIMIT = 25;
const DELAY_MS = 2200;

const LEGENDA_QUERIDOMETRO =
  `🌡️ *QUERIDÔMETRO +18 OFICIAL DO GRUPO* 🌡️\n\n` +
  `_Reaja com o emoji na mensagem de cada pessoa abaixo!_\n\n` +
  `💋 — Já está meio caminho andado para um date\n` +
  `🔥 — Tenho muito tesão nessa pessoa\n` +
  `😈 — Muito gostoso(a)\n` +
  `👀 — Esperando uma brecha pra me aproximar\n` +
  `🎯 — Tô só esperando o momento certo de atacar\n` +
  `🔞 — Vontade não falta, por enquanto só no pensamento\n` +
  `😁 — Gostaria de conhecer melhor\n` +
  `🍻 — Parceiro(a) de copo e muito gente boa\n` +
  `💙 — Seríamos bons amigos(as)\n` +
  `🤡 — Emocionado(a)\n` +
  `🪴 — Planta (só observa e quase não aparece)\n` +
  `🧊 — Sumido(a) do grupo`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getParticipantJid(p) {
  return p?.id || p?.jid || p?.lid || "";
}

function getActivityScore(atividade, participant) {
  const candidates = [
    onlyNumbers(participant?.id),
    onlyNumbers(participant?.lid),
    onlyNumbers(participant?.phoneNumber),
    onlyNumbers(participant?.jid),
  ].filter(Boolean);

  for (const num of candidates) {
    const reg = atividade[num];
    if (reg) {
      return (
        (Number(reg.mensagensSemana) || 0) * 10 +
        (Number(reg.mensagensMes) || 0) * 2 +
        (Number(reg.totalMensagens) || 0)
      );
    }
  }
  return 0;
}

export default {
  name: "queridometro",
  description: "Envia o Queridômetro +18 e marca membros para reação com emojis",
  commands: ["queridometro", "termometro"],
  usage: `${PREFIX}queridometro [quantidade (3-25) ou @membros]`,

  handle: async ({
    socket,
    remoteJid,
    args,
    webMessage,
    sendErrorReply,
    sendSuccessReact,
  }) => {
    try {
      if (!remoteJid?.endsWith("@g.us")) {
        await sendErrorReply("Este comando só funciona em grupos.");
        return;
      }

      if (activeRuns.has(remoteJid)) {
        await sendErrorReply("Já existe um Queridômetro em andamento neste grupo. Aguarde terminar.");
        return;
      }

      const mentionedJids =
        webMessage?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

      const botDigits = new Set([
        onlyNumbers(BOT_LID),
        onlyNumbers(socket?.user?.id),
        onlyNumbers(socket?.user?.lid),
      ].filter(Boolean));

      let targets = [];

      if (mentionedJids.length > 0) {
        targets = mentionedJids.filter((jid) => !botDigits.has(onlyNumbers(jid)));
      } else {
        const parsedQty = Number.parseInt(args?.[0], 10);
        const limit = Number.isFinite(parsedQty)
          ? Math.min(MAX_LIMIT, Math.max(MIN_LIMIT, parsedQty))
          : DEFAULT_LIMIT;

        const meta = await socket.groupMetadata(remoteJid);
        const participants = (meta?.participants || []).filter((p) => {
          const jid = getParticipantJid(p);
          const num = onlyNumbers(jid);
          return Boolean(jid && num && !botDigits.has(num));
        });

        if (participants.length === 0) {
          await sendErrorReply("Não encontrei membros disponíveis neste grupo.");
          return;
        }

        const atividade = lerAtividadeMembros();
        const scored = participants.map((p) => ({
          jid: getParticipantJid(p),
          score: getActivityScore(atividade, p),
          rand: Math.random(),
        }));

        scored.sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return a.rand - b.rand;
        });

        targets = scored.slice(0, limit).map((item) => item.jid);
      }

      if (targets.length === 0) {
        await sendErrorReply("Nenhum membro válido para o Queridômetro.");
        return;
      }

      activeRuns.add(remoteJid);
      await sendSuccessReact();

      try {
        await socket.sendMessage(remoteJid, { text: LEGENDA_QUERIDOMETRO });
        await sleep(3000);

        for (const jid of targets) {
          const num = onlyNumbers(jid);
          if (!num) continue;
          await socket.sendMessage(remoteJid, {
            text: `🌡️ @${num}`,
            mentions: [jid],
          });
          await sleep(DELAY_MS);
        }

        infoLog(`[Queridometro] Enviado em ${remoteJid} para ${targets.length} membros.`);
      } finally {
        activeRuns.delete(remoteJid);
      }
    } catch (err) {
      activeRuns.delete(remoteJid);
      errorLog(`[Queridometro] Erro: ${err.message}`);
      await sendErrorReply(`Erro ao executar Queridômetro: ${err.message}`);
    }
  },
};
