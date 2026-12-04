import path from "node:path";
import { ASSETS_DIR, PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { onlyNumbers } from "../../../utils/index.js";

const FRASES_JANTAR = [
  (u, t) => `@${u} levou @${t} pra um jantar à luz de velas! 🍷✨`,
  (u, t) => `@${u} chamou @${t} pra jantar — e a sobremesa promete! 🍝😏`,
  (u, t) => `@${u} e @${t} fecharam a mesa VIP pro jantar de hoje! 🥂🍽️`,
  (u, t) => `@${u} convidou @${t} pra um jantar caprichado com vinho gelado! 🍷🔥`,
  (u, t) => `@${u} bancou o jantar de @${t} — será que vai ter after depois? 👀🥂`,
  (u, t) => `@${u} e @${t} estão num date de respeito jantando juntos! ✨🍽️`
];

export default {
  name: "jantar",
  description: "Convite um usuário para jantar.",
  commands: ["jantar", "janta"],
  usage: `${PREFIX}jantar @usuario`,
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
        "Você precisa mencionar um usuário ou responder uma mensagem para jantar."
      );

      return;
    }

    const userNumber = onlyNumbers(userLid);
    const targetNumber = onlyNumbers(targetLid);

    const frase = drawFromDeck(remoteJid, "funny-jantar", FRASES_JANTAR);

    await sendGifFromFile(
      path.resolve(ASSETS_DIR, "images", "funny", "gintama-gintoki.mp4"),
      frase(userNumber, targetNumber),
      [userLid, targetLid]
    );
  },
};
