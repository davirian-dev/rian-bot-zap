import { PREFIX } from "../../../config.js";
import { InvalidParameterError, WarningError } from "../../../errors/index.js";
import { isAdmin, isBotOwner } from "../../../middlewares/index.js";
import {
  criarBolao,
  fecharBolao,
  obterBolaoAtual,
  obterRankingBolao,
  registrarPalpite,
} from "../../../services/bolaoService.js";
import { getPrefix } from "../../../utils/database.js";

export default {
  name: "bolao",
  module: "futebol",
  description: "Bolão de palpites do grupo com ranking",
  commands: ["bolao"],
  usage: `${PREFIX}bolao [criar TimeA x TimeB | 2x1 | fechar 2x1 | ranking]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    fullArgs,
    remoteJid,
    userLid,
    pushName,
    socket,
    sendReply,
    sendSuccessReply,
  }) => {
    const p = getPrefix(remoteJid);
    const sub = String(args[0] || "").toLowerCase();

    if (!sub || sub === "status") {
      const atual = obterBolaoAtual(remoteJid);
      if (!atual) {
        await sendReply(
          `⚽ *BOLÃO DO GRUPO*\n\nNenhum bolão aberto agora.\n` +
            `• Admin cria: *${p}bolao criar Flamengo x Palmeiras*\n` +
            `• Ranking: *${p}bolao ranking*`,
        );
        return;
      }
      const total = Object.keys(atual.palpites || {}).length;
      await sendReply(
        `⚽ *BOLÃO ABERTO:* *${atual.timeA}* x *${atual.timeB}*\n` +
          `👥 Palpites registrados: *${total}*\n\n` +
          `Mande o seu com: *${p}bolao 2x1*`,
      );
      return;
    }

    if (sub === "ranking") {
      const ranking = obterRankingBolao(remoteJid);
      if (!ranking.length) {
        await sendReply("🏆 Ainda não há pontuação no ranking do bolão deste grupo.");
        return;
      }
      const lines = ranking
        .slice(0, 15)
        .map((r, i) => `${i + 1}º *${r.userName}* — ${r.pontos} pts`);
      await sendReply(`🏆 *RANKING DO BOLÃO*\n\n${lines.join("\n")}`);
      return;
    }

    if (sub === "criar") {
      const allowed = (await isAdmin({ remoteJid, userLid, socket })) || isBotOwner({ userLid });
      if (!allowed) {
        throw new WarningError("Apenas administradores podem abrir um bolão.");
      }

      const raw = fullArgs.replace(/^criar\s+/i, "").trim();
      const parts = raw.split(/\s+x\s+/i);
      if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
        throw new InvalidParameterError(`Use: *${p}bolao criar Time A x Time B*`);
      }

      const bolao = criarBolao(remoteJid, parts[0], parts[1], userLid);
      await sendSuccessReply(
        `⚽ *BOLÃO ABERTO!*\n\n*${bolao.timeA}* x *${bolao.timeB}*\n` +
          `Mandem seus palpites com: *${p}bolao 2x1*\n` +
          `• Placar exato: *3 pts* | Resultado certo: *1 pt*`,
      );
      return;
    }

    if (sub === "fechar") {
      const allowed = (await isAdmin({ remoteJid, userLid, socket })) || isBotOwner({ userLid });
      if (!allowed) {
        throw new WarningError("Apenas administradores podem fechar o bolão.");
      }

      const scoreMatch = fullArgs.replace(/^fechar\s+/i, "").trim().match(/^(\d+)\s*[xX]\s*(\d+)$/);
      if (!scoreMatch) {
        throw new InvalidParameterError(`Informe o placar final. Ex.: *${p}bolao fechar 2x1*`);
      }

      const res = fecharBolao(remoteJid, scoreMatch[1], scoreMatch[2]);
      if (!res.ok) {
        throw new WarningError(res.error);
      }

      const winnersText = res.winners.length
        ? res.winners.map((w) => `• *${w.userName}* (${w.golsA}x${w.golsB}) → +${w.pts} pt(s)`).join("\n")
        : "Ninguém pontuou nesta rodada.";

      await sendSuccessReply(
        `🏁 *BOLÃO ENCERRADO!*\n\n` +
          `*${res.closed.timeA}* ${res.finalA} x ${res.finalB} *${res.closed.timeB}*\n\n` +
          `🎯 *Pontuaram:*\n${winnersText}`,
      );
      return;
    }

    const palpiteMatch = fullArgs.trim().match(/^(\d+)\s*[xX]\s*(\d+)$/);
    if (!palpiteMatch) {
      throw new InvalidParameterError(`Formato inválido. Use: *${p}bolao 2x1*`);
    }

    const res = registrarPalpite(remoteJid, userLid, pushName, palpiteMatch[1], palpiteMatch[2]);
    if (!res.ok) {
      throw new WarningError(res.error);
    }

    await sendSuccessReply(
      `✅ Palpite registrado para *${res.bolao.timeA}* ${palpiteMatch[1]} x ${palpiteMatch[2]} *${res.bolao.timeB}*!`,
    );
  },
};
