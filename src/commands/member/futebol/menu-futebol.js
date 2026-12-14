import { BOT_NAME, PREFIX } from "../../../config.js";
import { getPrefix } from "../../../utils/database.js";

export default {
  name: "menu-futebol",
  module: "futebol",
  description: "Exibe o menu de comandos de futebol e campeonatos",
  commands: ["menufutebol"],
  usage: `${PREFIX}menufutebol`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply }) => {
    const p = getPrefix(remoteJid);
    await sendReply(
      `⚽ *MENU FUTEBOL — ${BOT_NAME.toUpperCase()}*\n\n` +
        `• *${p}aovivo* / *${p}jogoshoje* ➔ Placar ao vivo e jogos do dia\n` +
        `• *${p}tabela* [liga] / *${p}brasileirao* ➔ Classificação e rodada atualizadas\n` +
        `• *${p}artilharia* [liga] ➔ Artilheiros e assistências da temporada\n` +
        `• *${p}proximojogo* [time] / *${p}ultimosjogos* [time] ➔ Próximo jogo e últimos resultados\n` +
        `• *${p}partidas* / *${p}ondepassa* [liga] ➔ Jogos e canais de transmissão\n` +
        `• *${p}bolao* ➔ Bolão de palpites do grupo com ranking\n` +
        `• *${p}torneio* ➔ Campeonato mata-mata (eFootball / EA FC)\n\n` +
        `💡 *Menu gamer:* ${p}menugamer`,
    );
  },
};
