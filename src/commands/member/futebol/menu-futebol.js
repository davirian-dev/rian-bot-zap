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
        `• *${p}partidas* / *${p}ondepassa* [time|liga] ➔ Próximo jogo e onde passa\n` +
        `• *${p}bolao* ➔ Bolão do grupo (manual + automático da rodada: *${p}bolao auto 1*)\n` +
        `• *${p}alerta time* [time] ➔ Aviso no PV ~1h antes, no gol e no fim (*${p}alerta off* desliga)\n` +
        `• *${p}torneio* ➔ Campeonato mata-mata (eFootball / EA FC)\n` +
        `• *${p}jogador* ➔ Teu perfil do jogador FutGamer (time, posição na pelada/freestyle)\n` +
        `• *${p}rank* [hoje/semana/geral] ➔ Ranking FutGamer das salas\n` +
        `• *${p}jornalfutgamer* ➔ Última edição do Jornal FutGamer\n\n` +
        `💡 *Menu gamer:* ${p}menugamer`,
    );
  },
};
