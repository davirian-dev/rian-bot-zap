import { PREFIX } from "../../config.js";
export default {
  name: "react",
  description: "Reage na mensagem respondida com o emoji escolhido",
  commands: ["react", "reagir"],
  usage: `${PREFIX}react 🔥 (respondendo uma mensagem)`,
  handle: async ({ socket, remoteJid, webMessage, fullArgs, sendErrorReply }) => {
    const emoji = (fullArgs || "❤️").trim().split(/\s+/)[0];
    const ctx = webMessage?.message?.extendedTextMessage?.contextInfo;
    if (!ctx?.stanzaId) return sendErrorReply(`Responde uma mensagem com ${PREFIX}react 🔥`);
    await socket.sendMessage(remoteJid, {
      react: { text: emoji, key: { remoteJid, id: ctx.stanzaId, participant: ctx.participant, fromMe: false } },
    });
  },
};
