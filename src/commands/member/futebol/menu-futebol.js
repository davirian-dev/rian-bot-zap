import { BOT_NAME, PREFIX } from "../../../config.js";
import { getPrefix } from "../../../utils/database.js";

export default {
  name: "menu-futebol",
  module: "futebol",
  description: "Exibe o menu de comandos de futebol e campeonatos",
  commands: ["menufutebol", "futebol"],
  usage: `${PREFIX}menufutebol`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply }) => {
    const p = getPrefix(remoteJid);
    await sendReply(
      `⚽ *MENU FUTEBOL — ${BOT_NAME.toUpperCase()}*\n\n` +
        `• *${p}partidas* [liga] ➔ Jogos de hoje e placares ao vivo\n` +
        `• *${p}brasileirao* / *${p}tabelafut* [liga] ➔ Classificação atualizada (bra, lib, ucl, pl, laliga)\n` +
        `• *${p}ondepassa* [liga] ➔ Canais de transmissão dos jogos\n` +
        `• *${p}bolao* ➔ Bolão do grupo com ranking de pontos\n` +
        `• *${p}torneio* ➔ Campeonato mata-mata (eFootball / EA FC / valendo Pix)\n\n` +
        `💡 *Ligas suportadas:* bra, lib, ucl, pl, laliga`,
    );
  },
};
