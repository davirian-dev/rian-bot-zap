import path from "node:path";
import { ASSETS_DIR, PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { onlyNumbers } from "../../../utils/index.js";

const FRASES_MATAR = [
  (u, t) => `@${u} eliminou @${t} do servidor sem dó nem piedade! 💀🔥`,
  (u, t) => `@${u} deu game over instantâneo em @${t}! ⚰️🎮`,
  (u, t) => `@${u} mandou @${t} direto pro lobby! Press F no chat! 🫡💀`,
  (u, t) => `@${u} acabou com a raça de @${t} em 3 segundos! ⚡💀`,
  (u, t) => `@${u} não perdoou e riscou @${t} da lista dos vivos! 😈⚰️`,
  (u, t) => `@${u} deu um golpe fatal em @${t} — alguém chama a ambulância! 🚑😂`
];

export default {
  name: "matar",
  description: "Mata um usuário desejado.",
  commands: ["matar", "mata"],
  usage: `${PREFIX}matar @usuario`,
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
        "Você precisa mencionar um usuário ou responder uma mensagem para matar."
      );

      return;
    }

    const userNumber = onlyNumbers(userLid);
    const targetNumber = onlyNumbers(targetLid);

    const frase = drawFromDeck(remoteJid, "funny-matar", FRASES_MATAR);

    await sendGifFromFile(
      path.resolve(ASSETS_DIR, "images", "funny", "yumeko-mirai-nikki.mp4"),
      frase(userNumber, targetNumber),
      [userLid, targetLid]
    );
  },
};
