import path from "node:path";
import { ASSETS_DIR, PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { onlyNumbers } from "../../../utils/index.js";

const FRASES_LUTAR = [
  (u, t) => `@${u} puxou um mano a mano insano com @${t}! ⚔️🔥`,
  (u, t) => `@${u} e @${t} transformaram o grupo num ringue de UFC! 🥊💥`,
  (u, t) => `@${u} chamou @${t} pro x1 sem perder tempo — façam suas apostas! 🎲⚔️`,
  (u, t) => `@${u} partiu pra cima de @${t} numa batalha digna de final de campeonato! 🏆🔥`,
  (u, t) => `@${u} e @${t} estão trocando golpes em câmera lenta no meio do chat! 🎬🥊`,
  (u, t) => `@${u} encarou @${t} no olho e o pau quebrou na hora! ⚡💥`
];

export default {
  name: "lutar",
  description: "Lute um mano a mano ou bata no seu inimigo!",
  commands: ["lutar", "luta"],
  usage: `${PREFIX}lutar @usuario`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    remoteJid,
    sendGifFromFile,
    sendErrorReply,
    userLid,
    replyLid,
    args,
    isReply,
  }) => {
    if (!args.length && !isReply) {
      throw new InvalidParameterError(
        "Você precisa mencionar ou marcar um membro!"
      );
    }

    const targetLid = isReply
      ? replyLid
      : args[0]
      ? `${onlyNumbers(args[0])}@lid`
      : null;

    if (!targetLid) {
      await sendErrorReply(
        "Você precisa mencionar um usuário ou responder uma mensagem para lutar."
      );

      return;
    }

    const userNumber = onlyNumbers(userLid);
    const targetNumber = onlyNumbers(targetLid);

    const frase = drawFromDeck(remoteJid, "funny-lutar", FRASES_LUTAR);

    await sendGifFromFile(
      path.resolve(ASSETS_DIR, "images", "funny", "sung-jin-woo-jinwoo.mp4"),
      frase(userNumber, targetNumber),
      [userLid, targetLid]
    );
  },
};
