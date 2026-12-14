import { PREFIX } from "../../../config.js";
import { InvalidParameterError, WarningError } from "../../../errors/index.js";
import { isAdmin, isBotOwner } from "../../../middlewares/index.js";
import {
  confirmarPagamento,
  criarTorneio,
  encerrarTorneio,
  entrarTorneio,
  obterTorneio,
  registrarPlacar,
  sairTorneio,
  sortearChaves,
} from "../../../services/torneioService.js";
import { getPrefix } from "../../../utils/database.js";

function formatMatchLine(m) {
  const a = m.playerA?.nick || "A definir";
  if (m.bye) {
    return `• Jogo #${m.id}: *${a}* (BYE — avança direto ✅)`;
  }
  const b = m.playerB?.nick || "A definir";
  if (m.winner) {
    return `• Jogo #${m.id}: *${a}* ${m.golsA} x ${m.golsB} *${b}* → 🏆 *${m.winner.nick}*`;
  }
  return `• Jogo #${m.id}: *${a}* vs *${b}*`;
}

export default {
  name: "torneio",
  modules: ["futebol", "gamer"],
  description: "Gerencia campeonatos mata-mata (eFootball, EA FC, jogos em geral)",
  commands: ["torneio", "campeonato", "camp"],
  usage: `${PREFIX}torneio [criar | entrar | sair | lista | pagar @user | sortear | chave | placar | encerrar]`,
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
    webMessage,
    sendReply,
    sendSuccessReply,
  }) => {
    const p = getPrefix(remoteJid);
    const sub = String(args[0] || "lista").toLowerCase();

    if (sub === "lista" || sub === "status") {
      const t = obterTorneio(remoteJid);
      if (!t) {
        await sendReply(
          `🏆 *TORNEIO DO GRUPO*\n\nNenhum campeonato ativo.\n` +
            `• Admin cria: *${p}torneio criar Copa eFootball | 8 | R$10*\n` +
            `• Jogador entra: *${p}torneio entrar SeuNick*`,
        );
        return;
      }

      const pagos = t.inscritos.filter((i) => i.status === "pago").length;
      const lista = t.inscritos.length
        ? t.inscritos
            .map(
              (i, idx) =>
                `${idx + 1}. *${i.nick}* — ${i.status === "pago" ? "✅ Pago" : "⏳ Pendente"}`,
            )
            .join("\n")
        : "Nenhum inscrito ainda.";

      await sendReply(
        `🏆 *${t.nome.toUpperCase()}*\n` +
          `📌 Status: *${t.status}* | Taxa: *${t.taxa}*\n` +
          `👥 Inscritos: *${t.inscritos.length}/${t.vagas}* (${pagos} confirmados)\n\n` +
          `${lista}`,
      );
      return;
    }

    if (sub === "criar") {
      const allowed = (await isAdmin({ remoteJid, userLid, socket })) || isBotOwner({ userLid });
      if (!allowed) {
        throw new WarningError("Apenas administradores podem criar um torneio.");
      }

      const raw = fullArgs.replace(/^criar\s+/i, "").trim();
      const [nome, vagasRaw, taxaRaw] = raw.split("|").map((s) => s.trim());
      if (!nome) {
        throw new InvalidParameterError(
          `Use: *${p}torneio criar Nome do Camp | 8 | R$10* (ou Grátis)`,
        );
      }

      const t = criarTorneio(remoteJid, {
        nome,
        vagas: Number(vagasRaw) || 8,
        taxa: taxaRaw || "Grátis",
        criadoPor: userLid,
      });

      await sendSuccessReply(
        `🏆 *TORNEIO CRIADO: ${t.nome}*\n` +
          `👥 Vagas: *${t.vagas}* | 💰 Taxa: *${t.taxa}*\n\n` +
          `Para participar, mande: *${p}torneio entrar SeuNick*`,
      );
      return;
    }

    if (sub === "entrar") {
      const nick = fullArgs.replace(/^entrar\s*/i, "").trim() || pushName || userLid.split("@")[0];
      const res = entrarTorneio(remoteJid, { userId: userLid, nick });
      if (!res.ok) {
        throw new WarningError(res.error);
      }

      const statusMsg =
        res.player.status === "pago"
          ? "✅ Inscrição confirmada!"
          : `⏳ Inscrição pendente! Envie o comprovante para um admin confirmar com *${p}torneio pagar @voce*.`;

      await sendSuccessReply(
        `🎮 *${res.player.nick}* entrou em *${res.torneio.nome}* (${res.torneio.inscritos.length}/${res.torneio.vagas}).\n${statusMsg}`,
      );
      return;
    }

    if (sub === "sair") {
      const res = sairTorneio(remoteJid, userLid);
      if (!res.ok) {
        throw new WarningError(res.error);
      }
      await sendSuccessReply("👋 Você saiu do torneio.");
      return;
    }

    if (sub === "pagar") {
      const allowed = (await isAdmin({ remoteJid, userLid, socket })) || isBotOwner({ userLid });
      if (!allowed) {
        throw new WarningError("Apenas administradores podem confirmar pagamentos.");
      }

      const ctx = webMessage?.message?.extendedTextMessage?.contextInfo;
      const target = ctx?.mentionedJid?.[0] || ctx?.participant;
      if (!target) {
        throw new InvalidParameterError(`Marque o jogador ou responda a mensagem dele: *${p}torneio pagar @jogador*`);
      }

      const res = confirmarPagamento(remoteJid, target);
      if (!res.ok) {
        throw new WarningError(res.error);
      }
      await sendSuccessReply(`✅ Pagamento confirmado para *${res.player.nick}*!`);
      return;
    }

    if (sub === "sortear") {
      const allowed = (await isAdmin({ remoteJid, userLid, socket })) || isBotOwner({ userLid });
      if (!allowed) {
        throw new WarningError("Apenas administradores podem sortear as chaves.");
      }

      const res = sortearChaves(remoteJid);
      if (!res.ok) {
        throw new WarningError(res.error);
      }

      const fase = res.torneio.fases[res.torneio.fases.length - 1];
      const lines = fase.matches.map(formatMatchLine).join("\n");
      await sendSuccessReply(
        `🎲 *CHAVES SORTEADAS — ${res.torneio.nome.toUpperCase()}*\n` +
          `📌 *${fase.nome}*\n\n${lines}\n\n` +
          `Admin registra placar com: *${p}torneio placar 1 2x1*`,
      );
      return;
    }

    if (sub === "chave" || sub === "tabela") {
      const t = obterTorneio(remoteJid);
      if (!t || !t.fases.length) {
        await sendReply("🏆 As chaves ainda não foram sorteadas.");
        return;
      }
      const fase = t.fases.find((f) => f.numero === t.faseAtual) || t.fases[t.fases.length - 1];
      const lines = fase.matches.map(formatMatchLine).join("\n");
      const champLine = t.campeao ? `\n\n🥇 *CAMPEÃO:* *${t.campeao.nick}* 🏆` : "";
      await sendReply(`🏆 *${t.nome.toUpperCase()} — ${fase.nome}*\n\n${lines}${champLine}`);
      return;
    }

    if (sub === "placar") {
      const allowed = (await isAdmin({ remoteJid, userLid, socket })) || isBotOwner({ userLid });
      if (!allowed) {
        throw new WarningError("Apenas administradores podem registrar placares.");
      }

      const matchArg = args[1];
      const scoreArg = args[2];
      const scoreMatch = String(scoreArg || "").match(/^(\d+)\s*[xX]\s*(\d+)$/);
      if (!matchArg || !scoreMatch) {
        throw new InvalidParameterError(`Use: *${p}torneio placar <nº do jogo> <A>x<B>* (ex.: *${p}torneio placar 1 2x1*)`);
      }

      const res = registrarPlacar(remoteJid, matchArg, scoreMatch[1], scoreMatch[2]);
      if (!res.ok) {
        throw new WarningError(res.error);
      }

      if (res.finished) {
        await sendSuccessReply(
          `🏆🎉 *TEMOS UM CAMPEÃO!*\n\n` +
            `Torneio: *${res.torneio.nome}*\n` +
            `🥇 Campeão: *${res.campeao.nick}*`,
        );
        return;
      }

      if (res.nextPhaseCreated) {
        const nextFase = res.torneio.fases[res.torneio.fases.length - 1];
        const lines = nextFase.matches.map(formatMatchLine).join("\n");
        await sendSuccessReply(
          `✅ Placar registrado! Todos os jogos da fase terminaram.\n\n` +
            `🔥 *PRÓXIMA FASE: ${nextFase.nome}*\n\n${lines}`,
        );
        return;
      }

      await sendSuccessReply(
        `✅ Placar registrado no Jogo #${res.match.id}: *${res.match.winner.nick}* avançou!`,
      );
      return;
    }

    if (sub === "encerrar") {
      const allowed = (await isAdmin({ remoteJid, userLid, socket })) || isBotOwner({ userLid });
      if (!allowed) {
        throw new WarningError("Apenas administradores podem encerrar o torneio.");
      }
      if (!encerrarTorneio(remoteJid)) {
        throw new WarningError("Não há torneio ativo neste grupo.");
      }
      await sendSuccessReply("🔒 Torneio encerrado e removido do grupo.");
      return;
    }

    throw new InvalidParameterError(
      `Subcomando inválido. Use: *${p}torneio criar | entrar | sair | lista | pagar | sortear | chave | placar | encerrar*`,
    );
  },
};
