import path from "node:path";
import { ASSETS_DIR, PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { onlyNumbers } from "../../../utils/index.js";

const FRASES_BEIJAR = [
  (u, t) => `@${u} deu um beijão de cinema em @${t}! 💋🔥`,
  (u, t) => `@${u} puxou @${t} pela nuca e mandou um beijo daqueles! 😈💋`,
  (u, t) => `@${u} roubou um beijo inesperado de @${t} na frente do grupo todo! 👀💘`,
  (u, t) => `@${u} e @${t} trocaram um beijo demorado que subiu a temperatura do chat! 🌡️💋`,
  (u, t) => `@${u} não resistiu e beijou @${t} sem pedir licença! 😏🔥`,
  (u, t) => `@${u} deu um beijo lento e envolvente em @${t}! ✨💋`,
  (u, t) => `@${u} lascou um beijo caprichado em @${t} — o grupo shippa! 💘🥂`
];

export default {
  name: "beijar",
  description: "Beija um usuário que você ama.",
  commands: ["beijar", "beija", "beijo", "kiss"],
  usage: `${PREFIX}beijar @usuario`,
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
        "Você precisa mencionar um usuário ou responder uma mensagem para beijar."
      );

      return;
    }

    const userNumber = onlyNumbers(userLid);
    const targetNumber = onlyNumbers(targetLid);

    const frase = drawFromDeck(remoteJid, "funny-beijar", FRASES_BEIJAR);

    await sendGifFromFile(
      path.resolve(ASSETS_DIR, "images", "funny", "kiss.mp4"),
      frase(userNumber, targetNumber),
      [userLid, targetLid]
    );
  },
};
