import { PREFIX } from "../../../config.js";
import { isOptedOutFromGames } from "../../../services/gameOptOut.js";
import { isGroup, onlyNumbers } from "../../../utils/index.js";

export default {
  name: "grava-pega-passa",
  description:
    "Sorteia 3 membros do grupo para escolher com quem grava collab, quem pega no off e quem passa",
  commands: [
    "gravapegapassa",
    "grava-pega-passa",
    "grava_pega_passa",
    "gpp",
    "pegapassa",
  ],
  usage: `${PREFIX}gravapegapassa`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    remoteJid,
    userLid,
    socket,
    sendErrorReply,
    sendText,
    sendReact,
  }) => {
    if (!isGroup(remoteJid)) {
      return await sendErrorReply("Este comando só pode ser usado em grupos.");
    }

    const metadata = await socket.groupMetadata(remoteJid);
    const botDigits = onlyNumbers(socket.user?.id || "");
    const callerDigits = onlyNumbers(userLid || "");

    const pool = (metadata?.participants || [])
      .map((p) => p.id)
      .filter((id) => {
        const d = onlyNumbers(id);
        return d && d !== botDigits && d !== callerDigits && !isOptedOutFromGames(id);
      });

    if (pool.length < 3) {
      return await sendErrorReply(
        "Precisa de pelo menos 3 outros membros no grupo para jogar!"
      );
    }

    const picked = [];
    const available = [...pool];
    for (let i = 0; i < 3; i++) {
      const idx = Math.floor(Math.random() * available.length);
      picked.push(available.splice(idx, 1)[0]);
    }

    const mentions = [userLid, ...picked].filter(Boolean);
    const playerTag = userLid ? `@${userLid.split("@")[0]}` : "Jogador(a)";

    await sendReact("🔥");
    await sendText(
      `🎬 *GRAVA, PEGA OU PASSA!* 🔥😈\n\n` +
      `A vez é sua, ${playerTag}! Os 3 sorteados foram:\n\n` +
      `1️⃣ @${picked[0].split("@")[0]}\n` +
      `2️⃣ @${picked[1].split("@")[0]}\n` +
      `3️⃣ @${picked[2].split("@")[0]}\n\n` +
      `👉 *Responda sem arregar:*\n` +
      `🎬 *Grava* (collab +18): quem?\n` +
      `🔥 *Pega* (no off / sigilo): quem?\n` +
      `👋 *Passa*: quem?\n\n` +
      `_O grupo inteiro tá esperando a resposta!_ 👀🥂`,
      mentions
    );
  },
};
