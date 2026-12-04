import path from "node:path";
import { ASSETS_DIR, PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { onlyNumbers } from "../../../utils/index.js";

const FRASES_ABRACAR = [
  (u, t) => `@${u} deu um abraço apaixonante em @${t}! 🫂✨`,
  (u, t) => `@${u} puxou @${t} pra um abraço daqueles de tirar o fôlego! 🫂🔥`,
  (u, t) => `@${u} abraçou @${t} tão apertado que quase não solta mais! 💛`,
  (u, t) => `@${u} envolveu @${t} num abraço quentinho e cheio de dengo! 🥰`,
  (u, t) => `@${u} chegou por trás e deu um abraço surpresa em @${t}! 😏🫂`,
  (u, t) => `@${u} deu aquele abraço demorado em @${t} que já vale por mil palavras! ✨`,
  (u, t) => `@${u} colou o corpo no de @${t} num abraço cheio de segundas intenções! 🔥🫂`
];

export default {
  name: "abracar",
  description: "Abraça um usuário desejado.",
  commands: ["abracar", "abraca", "abraco", "abracos"],
  usage: `${PREFIX}abracar @usuario`,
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
        "Você precisa mencionar um usuário ou responder uma mensagem para abraçar."
      );

      return;
    }

    const userNumber = onlyNumbers(userLid);
    const targetNumber = onlyNumbers(targetLid);

    const frase = drawFromDeck(remoteJid, "funny-abracar", FRASES_ABRACAR);

    await sendGifFromFile(
      path.resolve(ASSETS_DIR, "images", "funny", "hug-darker-than-black.mp4"),
      frase(userNumber, targetNumber),
      [userLid, targetLid]
    );
  },
};
