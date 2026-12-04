import { PREFIX } from "../../../config.js";
import {
  isOptedOutFromGames,
  setGameOptOut,
} from "../../../services/gameOptOut.js";

export default {
  name: "jogos-pref",
  description:
    "Ativa ou desativa sua participação em sorteios de brincadeiras (!jogos off / !jogos on)",
  commands: ["modojogos", "jogosoff", "jogoson"],
  usage: `${PREFIX}jogosoff ou ${PREFIX}jogoson`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    commandName,
    userLid,
    sendSuccessReply,
    sendReply,
  }) => {
    const cmd = (commandName || "").toLowerCase();
    const sub = (args[0] || "").toLowerCase().trim();

    if (cmd === "jogosoff" || sub === "off" || sub === "0" || sub === "desativar") {
      setGameOptOut(userLid, true);
      return await sendSuccessReply(
        "🛡️ *Jogos DESATIVADOS para você!*\nVocê não será mais sorteado(a) em brincadeiras como `!gravapegapassa` ou `!duelo`. Para voltar, use `!jogos on`."
      );
    }

    if (cmd === "jogoson" || sub === "on" || sub === "1" || sub === "ativar") {
      setGameOptOut(userLid, false);
      return await sendSuccessReply(
        "🎲 *Jogos ATIVADOS para você!*\nVocê voltou a participar normalmente dos sorteios e brincadeiras do grupo."
      );
    }

    const optedOut = isOptedOutFromGames(userLid);
    return await sendReply(
      `🎮 *Sua preferência de jogos:* ${optedOut ? "DESATIVADO (só networking) 🛡️" : "ATIVADO (participando) 🎲"}\n\n` +
      `• *${PREFIX}jogos off* — Não ser sorteado(a) em brincadeiras\n` +
      `• *${PREFIX}jogos on* — Voltar a participar das brincadeiras`
    );
  },
};
