import { PREFIX } from "../../config.js";
export default {
  name: "linkgp",
  description: "Mostra o link de convite do grupo",
  commands: ["linkgp", "linkgrupo"],
  usage: `${PREFIX}linkgp`,
  handle: async ({ socket, remoteJid, sendReply, sendErrorReply }) => {
    if (!remoteJid?.endsWith("@g.us")) return sendErrorReply("Só funciona em grupo.");
    try {
      const code = await socket.groupInviteCode(remoteJid);
      await sendReply(`🔗 Link do grupo:\nhttps://chat.whatsapp.com/${code}`);
    } catch {
      await sendErrorReply("Não consegui pegar o link. O bot precisa ser admin do grupo.");
    }
  },
};
