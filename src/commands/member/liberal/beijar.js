import path from "node:path";
import fs from "node:fs";
import { ASSETS_DIR, PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { sendStickerReaction } from "../../../services/stickerReaction.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const REACTIONS_DIR = path.join(ASSETS_DIR, "stickers", "reactions");

const ACTIONS = {
  beijo: {
    emoji: "💋",
    frases: [
      (s, t) => `🔥 @${s} deu um beijo bem gostoso e demorado em @${t}! 💋✨`,
      (s, t) => `😈 @${s} puxou @${t} pela cintura e mandou um beijo de tirar o ar! 💋🔥`,
      (s, t) => `💋 @${s} encostou @${t} na parede e deu aquele beijo quente! 🌡️`,
      (s, t) => `🔥 @${s} deu um beijo lento com pegada firme em @${t}! 😈💋`,
      (s, t) => `😏 @${s} começou no pescoço e terminou com um beijão em @${t}! 💋✨`,
      (s, t) => `🔥 @${s} lascou um beijo proibido em @${t} — o grupo inteiro arrepiou! 💋`
    ]
  },
  mordida: {
    emoji: "😈",
    frases: [
      (s, t) => `🔥 @${s} deu uma mordidinha safada no pescoço de @${t}! 😈✨`,
      (s, t) => `😈 @${s} mordiscou o lábio inferior de @${t} bem devagar! 🔥`,
      (s, t) => `🌶️ @${s} deu uma mordida de arrepiar na orelha de @${t}! 😈`,
      (s, t) => `🔥 @${s} deixou sua marca com uma mordidinha gostosa em @${t}! 😈💋`,
      (s, t) => `😏 @${s} chegou sussurrando e deu uma mordida surpresa em @${t}! 🔥`,
      (s, t) => `😈 @${s} mordeu o ombro de @${t} sem dó — clima esquentou de vez! 🌡️`
    ]
  },
  abraco: {
    emoji: "🫂",
    frases: [
      (s, t) => `🔥 @${s} deu um abraço bem apertado e quentinho em @${t}! 🫂✨`,
      (s, t) => `😈 @${s} abraçou @${t} por trás colando o corpo inteirinho! 🫂🔥`,
      (s, t) => `✨ @${s} envolveu @${t} num abraço demorado com mão boba! 😏🫂`,
      (s, t) => `🔥 @${s} puxou @${t} pra perto num abraço que já virou preliminar! 🫂`,
      (s, t) => `🥰 @${s} deu aquele abraço gostoso de sentir o perfume de @${t}! 🫂✨`,
      (s, t) => `😏 @${s} segurou @${t} num abraço quente que ninguém quer soltar! 🔥🫂`
    ]
  }
};

export default {
  name: "beijar",
  description: "Interação carinhosa e picante entre membros ou casais com figurinha.",
  commands: ["beijar-hot", "beijo-hot", "morder", "mordida", "abracar-hot"],
  usage: `${PREFIX}beijar @parceiro(a) (ou respondendo à mensagem dele)`,

  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    commandName,
    socket,
    remoteJid,
    webMessage,
    userLid,
    isReply,
    replyLid,
    args,
    sendReply,
    sendReact,
  }) => {
    let target = isReply
      ? replyLid
      : args[0] && args[0].includes("@")
      ? args[0].replace("@", "")
      : "";

    if (!target) {
      throw new InvalidParameterError(
        `Marque a pessoa ou responda a mensagem dela!\nExemplo: *${PREFIX}${commandName} @pessoa*`
      );
    }

    const senderNumber = userLid ? userLid.split("@")[0].split(":")[0] : "Alguém";
    const targetNumber = target.split("@")[0].split(":")[0];

    const actionKey = commandName.includes("mord")
      ? "mordida"
      : commandName.includes("abrac")
      ? "abraco"
      : "beijo";

    const action = ACTIONS[actionKey];

    await sendReact(action.emoji);

    const frase = drawFromDeck(remoteJid, `liberal-${actionKey}`, action.frases);
    const msg = frase(senderNumber, targetNumber);
    const mentions = [
      userLid || `${senderNumber}@lid`,
      target.includes("@") ? target : `${targetNumber}@lid`,
    ];

    await sendReply(msg, mentions);

    // Se respondeu a uma mensagem, aproveita e coloca a reação de figurinha do casal!
    const contextInfo =
      webMessage.message?.extendedTextMessage?.contextInfo ||
      webMessage.message?.imageMessage?.contextInfo;

    if (contextInfo?.stanzaId) {
      const casalPath = path.join(REACTIONS_DIR, "casal.webp");
      if (fs.existsSync(casalPath)) {
        try {
          const isGroup = remoteJid.endsWith("@g.us");
          const targetKey = {
            remoteJid,
            id: contextInfo.stanzaId,
            fromMe: Boolean(contextInfo.participant && socket.user?.id?.includes(contextInfo.participant.split("@")[0])),
            ...(isGroup && contextInfo.participant ? { participant: contextInfo.participant } : {}),
          };
          await sendStickerReaction(socket, remoteJid, targetKey, casalPath, { count: 3, delayMs: 250 });
        } catch (_) {}
      }
    }
  },
};
