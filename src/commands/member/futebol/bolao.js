import { PREFIX } from "../../../config.js";
import { InvalidParameterError, WarningError } from "../../../errors/index.js";
import { isAdmin, isBotOwner } from "../../../middlewares/index.js";
import {
  criarBolao,
  definirAutoBolao,
  fecharBolao,
  obterAutoBolao,
  obterBolaoAtual,
  obterRankingBolao,
  placarRodadaAuto,
  registrarPalpite,
  registrarPalpiteAuto,
} from "../../../services/bolaoService.js";
import { LIGAS } from "../../../utils/futebol.js";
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

function textoRodadaAuto(auto, p) {
  const rodada = auto.rodada;
  const linhas = rodada.jogos.map((j, i) => {
    const total = Object.keys(j.palpites || {}).length;
    const estado = j.pontuado
      ? j.anulado
        ? " — anulado"
        : ` — ${j.finalA} x ${j.finalB} ✅`
      : Date.now() >= new Date(j.date).getTime()
        ? " — palpites fechados 🔒"
        : ` — ${formatQuando(j.date)} (${total} palpites)`;
    return `${i + 1}. *${j.home}* x *${j.away}*${estado}`;
  });
  const placar = placarRodadaAuto(rodada);
  return (
    `⚽ *BOLÃO DA RODADA — ${rodada.ligaNome}*\n\n${linhas.join("\n")}\n\n` +
    `Palpite: *${p}bolao <nº do jogo> 2x1* (fecha no início de cada jogo)\n` +
    `🎯 Exato: *3 pts + 30 XP + 50 moedas* • Resultado: *1 pt + 10 XP + 20 moedas*` +
    (placar.length
      ? `\n\n🏆 *Parcial da rodada:*\n${placar.slice(0, 5).map((r, i) => `${i + 1}º ${r.userName} — ${r.pontos} pts`).join("\n")}`
      : "")
  );
}

export default {
  name: "bolao",
  module: "futebol",
  description: "Bolão de palpites do grupo (manual e automático da rodada) com ranking",
  commands: ["bolao"],
  usage: `${PREFIX}bolao [criar TimeA x TimeB | 2x1 | <nº> 2x1 | fechar 2x1 | ranking | auto 1/0]`,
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
    const ehGrupo = remoteJid?.endsWith("@g.us");

    // ── Bolão automático da rodada (ativação por admin, por grupo) ──
    if (sub === "auto") {
      if (!ehGrupo) {
        throw new WarningError("O bolão automático é por grupo: peça pra um admin ligar no grupo.");
      }
      const arg = String(args[1] || "").toLowerCase();
      const auto = obterAutoBolao(remoteJid);
      if (!arg || arg === "status") {
        const ligaNome = LIGAS[auto.liga]?.nome || auto.liga;
        await sendReply(
          `⚽ *BOLÃO AUTOMÁTICO:* ${auto.enabled ? "🟢 ligado" : "🔴 desligado"} (${ligaNome})\n\n` +
            (auto.rodada
              ? textoRodadaAuto(auto, p)
              : auto.enabled
                ? "Nenhuma rodada aberta agora: ele abre sozinho quando a próxima rodada estiver perto (até 4 dias antes) e anuncia aqui no grupo."
                : `Admin liga com: *${p}bolao auto 1* (ou *${p}bolao auto 1 premier* pra outra liga).\nLigas: ${Object.keys(LIGAS).join(", ")}`)
        );
        return;
      }
      const allowed = (await isAdmin({ remoteJid, userLid, socket })) || isBotOwner({ userLid });
      if (!allowed) {
        throw new WarningError("Apenas administradores podem ligar/desligar o bolão automático.");
      }
      if (arg === "1" || arg === "on" || arg === "ligar") {
        const ligaArg = String(args[2] || "").toLowerCase();
        if (ligaArg && !LIGAS[ligaArg]) {
          throw new InvalidParameterError(
            `Liga desconhecida. Opções: ${Object.keys(LIGAS).join(", ")}`
          );
        }
        const atualizado = definirAutoBolao(remoteJid, {
          enabled: true,
          liga: ligaArg || auto.liga || "brasileirao",
        });
        await sendSuccessReply(
          `⚽ *Bolão automático ligado!* (${LIGAS[atualizado.liga]?.nome})\n` +
            `Ele abre sozinho pra próxima rodada (até 4 dias antes do 1º jogo), fecha palpite no início de cada jogo, ` +
            `pontua com XP/moedas e anuncia o vencedor aqui.\nPalpite: *${p}bolao <nº do jogo> 2x1*`
        );
        return;
      }
      if (arg === "0" || arg === "off" || arg === "desligar") {
        definirAutoBolao(remoteJid, { enabled: false });
        await sendSuccessReply(
          "⚽ Bolão automático desligado. Se já houver rodada aberta, ela termina e pontua normalmente; nenhuma nova abre."
        );
        return;
      }
      throw new InvalidParameterError(`Use: *${p}bolao auto 1* | *${p}bolao auto 0* | *${p}bolao auto status*`);
    }

    if (!sub || sub === "status") {
      const atual = obterBolaoAtual(remoteJid);
      const auto = ehGrupo ? obterAutoBolao(remoteJid) : null;
      const partes = [];
      if (auto?.rodada) partes.push(textoRodadaAuto(auto, p));
      if (atual) {
        const total = Object.keys(atual.palpites || {}).length;
        partes.push(
          `⚽ *BOLÃO ABERTO:* *${atual.timeA}* x *${atual.timeB}*\n` +
            `👥 Palpites registrados: *${total}*\n\n` +
            `Mande o seu com: *${p}bolao 2x1*`
        );
      }
      if (!partes.length) {
        await sendReply(
          `⚽ *BOLÃO DO GRUPO*\n\nNenhum bolão aberto agora.\n` +
            `• Admin cria manual: *${p}bolao criar Flamengo x Palmeiras*\n` +
            `• Admin liga o automático da rodada: *${p}bolao auto 1*\n` +
            `• Ranking: *${p}bolao ranking*`
        );
        return;
      }
      await sendReply(partes.join("\n\n"));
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

    // Palpite na rodada automática: "!bolao 2 2x1" ou "!bolao palpite 2 2x1"
    const autoMatch = fullArgs.trim().match(/^(?:palpite\s+)?(\d{1,2})\s+(\d+)\s*[xX]\s*(\d+)$/);
    if (autoMatch) {
      const res = registrarPalpiteAuto(
        remoteJid,
        autoMatch[1],
        userLid,
        pushName,
        autoMatch[2],
        autoMatch[3]
      );
      if (!res.ok) {
        throw new WarningError(res.error);
      }
      await sendSuccessReply(
        `✅ Palpite registrado: *${res.jogo.home}* ${autoMatch[2]} x ${autoMatch[3]} *${res.jogo.away}*!`
      );
      return;
    }

    const palpiteMatch = fullArgs.trim().match(/^(\d+)\s*[xX]\s*(\d+)$/);
    if (!palpiteMatch) {
      throw new InvalidParameterError(
        `Formato inválido. Bolão manual: *${p}bolao 2x1* • Rodada automática: *${p}bolao <nº do jogo> 2x1*`
      );
    }

    const res = registrarPalpite(remoteJid, userLid, pushName, palpiteMatch[1], palpiteMatch[2]);
    if (!res.ok) {
      const auto = ehGrupo ? obterAutoBolao(remoteJid) : null;
      if (auto?.rodada) {
        throw new WarningError(
          `Na rodada automática o palpite leva o nº do jogo: *${p}bolao 1 ${palpiteMatch[1]}x${palpiteMatch[2]}* (lista em *${p}bolao*)`
        );
      }
      throw new WarningError(res.error);
    }

    await sendSuccessReply(
      `✅ Palpite registrado para *${res.bolao.timeA}* ${palpiteMatch[1]} x ${palpiteMatch[2]} *${res.bolao.timeB}*!`,
    );
  },
};
