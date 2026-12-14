import { PREFIX } from "../../../config.js";
import { InvalidParameterError, WarningError } from "../../../errors/index.js";
import { isAdmin, isBotOwner } from "../../../middlewares/index.js";
import {
  criarSquad,
  entrarSquad,
  fecharSquad,
  obterSquad,
  sairSquad,
} from "../../../services/squadService.js";
import { getPrefix } from "../../../utils/database.js";

export default {
  name: "squad",
  module: "gamer",
  description: "Monta lobby/squad para jogar em grupo",
  commands: ["squad", "lfg", "party"],
  usage: `${PREFIX}squad [criar <jogo> <vagas> | entrar | sair | ver | fechar]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    remoteJid,
    userLid,
    pushName,
    socket,
    sendReply,
    sendSuccessReply,
  }) => {
    const p = getPrefix(remoteJid);
    const sub = String(args[0] || "ver").toLowerCase();

    if (sub === "ver" || sub === "status") {
      const squad = obterSquad(remoteJid);
      if (!squad) {
        await sendReply(
          `🎮 *SQUAD DO GRUPO*\n\nNenhum squad aberto.\nCrie um com: *${p}squad criar Valorant 5*`,
        );
        return;
      }
      const lista = squad.membros.map((m, i) => `${i + 1}. ${m.userName}`).join("\n");
      await sendReply(
        `🎮 *SQUAD: ${squad.jogo}*\n` +
          `👥 Vagas: *${squad.membros.length}/${squad.vagas}*\n\n` +
          `${lista}\n\n` +
          `Entre com *${p}squad entrar*`,
      );
      return;
    }

    if (sub === "criar") {
      const rest = args.slice(1);
      if (!rest.length) {
        throw new InvalidParameterError(`Use: *${p}squad criar Valorant 5*`);
      }
      let vagas = 4;
      const last = Number(rest[rest.length - 1]);
      if (!Number.isNaN(last) && last >= 2 && last <= 20 && rest.length > 1) {
        vagas = last;
        rest.pop();
      }
      const jogo = rest.join(" ");
      const squad = criarSquad(remoteJid, jogo, vagas, userLid, pushName);
      await sendSuccessReply(
        `🎮 *SQUAD ABERTO: ${squad.jogo}*\n` +
          `👥 Vagas: *1/${squad.vagas}*\n` +
          `1. ${pushName || "Líder"}\n\n` +
          `Para entrar: *${p}squad entrar*`,
      );
      return;
    }

    if (sub === "entrar") {
      const res = entrarSquad(remoteJid, userLid, pushName);
      if (!res.ok) {
        throw new WarningError(res.error);
      }

      if (res.full) {
        const mentions = res.squad.membros.map((m) => m.userId);
        const lista = res.squad.membros
          .map((m, i) => `${i + 1}. @${m.userId.split("@")[0]}`)
          .join("\n");
        await sendReply(
          `🔥 *SQUAD COMPLETO: ${res.squad.jogo}!*\n\n${lista}\n\nBora pro jogo!`,
          mentions,
        );
        return;
      }

      await sendSuccessReply(
        `✅ *${pushName || "Jogador"}* entrou no squad *${res.squad.jogo}* (${res.squad.membros.length}/${res.squad.vagas}).`,
      );
      return;
    }

    if (sub === "sair") {
      const res = sairSquad(remoteJid, userLid);
      if (!res.ok) {
        throw new WarningError(res.error);
      }
      await sendSuccessReply(
        `👋 Você saiu do squad *${res.squad.jogo}* (${res.squad.membros.length}/${res.squad.vagas}).`,
      );
      return;
    }

    if (sub === "fechar") {
      const squad = obterSquad(remoteJid);
      if (!squad) {
        throw new WarningError("Não há squad aberto neste grupo.");
      }
      const allowed =
        squad.ownerId === userLid ||
        (await isAdmin({ remoteJid, userLid, socket })) ||
        isBotOwner({ userLid });
      if (!allowed) {
        throw new WarningError("Apenas quem abriu o squad ou um admin pode fechá-lo.");
      }
      fecharSquad(remoteJid);
      await sendSuccessReply("🔒 Squad encerrado.");
      return;
    }

    throw new InvalidParameterError(`Subcomando inválido. Use: *${p}squad criar | entrar | sair | ver | fechar*`);
  },
};
