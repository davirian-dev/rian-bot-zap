import path from "node:path";
import { ASSETS_DIR, PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { onlyNumbers } from "../../../utils/index.js";

const FRASES_TAPA = [
  (u, t) => `@${u} deu um tapa estalado na cara de @${t}! 👋💥`,
  (u, t) => `@${u} mandou um tapão de acordar @${t} pra vida! 😂👋`,
  (u, t) => `@${u} largou a mão em @${t} — o estalo ecoou no grupo inteiro! 🔊💥`,
  (u, t) => `@${u} deu um tapa bem dado em @${t} pra ver se toma jeito! 😤👋`,
  (u, t) => `@${u} soltou um tapa cinematográfico em @${t}! 🎬💥`,
  (u, t) => `@${u} não teve paciência e mandou logo um tapa em @${t}! 😅👋`,
  (u, t) => `@${u} aplicou um corretivo instantâneo em @${t} com um tapa certeiro! 💥`
];

export default {
  name: "tapa",
  description: "Dá um tapa em alguém.",
  commands: ["tapa"],
  usage: `${PREFIX}tapa @usuario`,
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
        "Você precisa mencionar um usuário ou responder uma mensagem para dar um tapa."
      );

      return;
    }

    const userNumber = onlyNumbers(userLid);
    const targetNumber = onlyNumbers(targetLid);

    const frase = drawFromDeck(remoteJid, "funny-tapa", FRASES_TAPA);

    await sendGifFromFile(
      path.resolve(ASSETS_DIR, "images", "funny", "slap-jjk.mp4"),
      frase(userNumber, targetNumber),
      [userLid, targetLid]
    );
  },
};
