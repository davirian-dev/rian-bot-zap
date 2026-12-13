import { PREFIX } from "../../config.js";
import { download } from "../../services/spider-x-api.js";
export default {
  name: "tiktok",
  description: "Baixa vídeo do TikTok",
  commands: ["tiktok", "ttk"],
  usage: `${PREFIX}tiktok <link>`,
  handle: async ({ fullArgs, socket, remoteJid, webMessage, sendErrorReply }) => {
    const url = (fullArgs || "").trim();
    if (!url.includes("tiktok.com")) return sendErrorReply(`Manda o link: ${PREFIX}tiktok https://www.tiktok.com/@usuario/video/123`);
    try {
      const data = await download("tiktok", url);
      const videoUrl = data?.url || data?.video || data?.data?.url || data?.result?.url;
      if (!videoUrl) return sendErrorReply("Não consegui baixar esse vídeo.");
      await socket.sendMessage(remoteJid, { video: { url: videoUrl }, caption: "🎵 TikTok baixado!" }, { quoted: webMessage });
    } catch { await sendErrorReply("Erro ao baixar. Confere o link e tenta de novo."); }
  },
};
