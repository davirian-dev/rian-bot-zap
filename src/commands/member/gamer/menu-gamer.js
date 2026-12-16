import { BOT_NAME, PREFIX } from "../../../config.js";
import { getPrefix } from "../../../utils/database.js";

export default {
  name: "menu-gamer",
  module: "gamer",
  description: "Exibe o menu de comandos gamer",
  commands: ["menugamer", "gamer"],
  usage: `${PREFIX}menugamer`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply }) => {
    const p = getPrefix(remoteJid);
    await sendReply(
      `🎮 *MENU GAMER — ${BOT_NAME.toUpperCase()}*\n\n` +
        `• *${p}epicgratis* ➔ Jogo grátis da semana na Epic\n` +
        `• *${p}jogosgratis* ➔ Jogos grátis ativos (Epic, Steam, PC)\n` +
        `• *${p}promojogo* [jogo] / *${p}promogamer* [nome] ➔ Promoções e descontos de jogos\n` +
        `• *${p}steam* [jogo] ➔ Preço, nota e jogadores online na Steam\n` +
        `• *${p}jogo* [nome] ➔ Ficha do jogo: capa, nota, tempo pra zerar (RAWG)\n` +
        `• *${p}live* [canal] ➔ Canal da Twitch ao vivo? Jogo e espectadores\n` +
        `• *${p}wishlist add* [jogo] ➔ Aviso no PV quando baixar de preço ou ficar grátis\n` +
        `• *${p}minecraft* [ip] / *${p}pokemon* [nome] / *${p}fortnite* ➔ Servidor MC, Pokédex e loja Fortnite\n` +
        `• *${p}squad* ➔ Montar lobby/fila para jogar em grupo\n` +
        `• *${p}sorteartimes* ➔ Dividir jogadores em 2 times (x5/x4)\n` +
        `• *${p}quizgamer* ➔ Quiz gamer com placar no grupo\n` +
        `• *${p}anime* [nome] ➔ Busca anime (capa, nota, sinopse) ou top em alta\n` +
        `• *${p}manga* [nome] ➔ Busca mangá (capa, nota, sinopse) ou top em alta\n` +
        `• *${p}torneio* ➔ Campeonato mata-mata (valendo Pix ou grátis)\n` +
        `• *${p}jogador* ➔ Criar/editar teu perfil do jogador FutGamer (nick, jogo, bairro, time)\n` +
        `• *${p}meujogador* / *${p}perfiljogador* / *${p}perfil* ➔ Tua ficha: patente, nível, XP e moedas FutGamer\n` +
        `• *${p}rank* [hoje/semana/geral] ➔ Ranking FutGamer das salas\n` +
        `• *${p}daily* ➔ Recompensa diária de moedas FutGamer\n` +
        `• *${p}jornalfutgamer* ➔ Última edição do Jornal FutGamer\n` +
        `• *${p}menufutebol* ➔ Menu de futebol e bolão`,
    );
  },
};
