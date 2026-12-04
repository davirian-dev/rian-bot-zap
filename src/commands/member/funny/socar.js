import path from "node:path";
import { ASSETS_DIR, PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { onlyNumbers } from "../../../utils/index.js";

const FRASES_SOCAR = [
  (u, t) => `@${u} deu um soco bombástico em @${t}! 👊💥`,
  (u, t) => `@${u} encaixou um cruzado de direita em @${t} — nocaute no 1º round! 🥊`,
  (u, t) => `@${u} mandou @${t} voando pro outro lado do grupo com um socão! 🚀💥`,
  (u, t) => `@${u} perdeu a linha e soltou um soco estilo anime em @${t}! ⚡👊`,
  (u, t) => `@${u} acertou um gancho certeiro em @${t} — chama o juiz! 🥊😂`,
  (u, t) => `@${u} deu um soco tão forte em @${t} que até o Wi-Fi oscilou! 💥`
];

export default {
  name: "socar",
  description: "Bate em um usuário com um soco.",
  commands: ["socar", "soca", "soco", "socao"],
  usage: `${PREFIX}socar @usuario`,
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
        "Você precisa mencionar um usuário ou responder uma mensagem para socar."
      );

      return;
    }

    const userNumber = onlyNumbers(userLid);
    const targetNumber = onlyNumbers(targetLid);

    const frase = drawFromDeck(remoteJid, "funny-socar", FRASES_SOCAR);

    await sendGifFromFile(
      path.resolve(
        ASSETS_DIR,
        "images",
        "funny",
        "some-guy-getting-punch-anime-punching-some-guy-anime.mp4"
      ),
      frase(userNumber, targetNumber),
      [userLid, targetLid]
    );
  },
};
