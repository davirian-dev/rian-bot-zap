import { BOT_NAME, PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import { readMore } from "../../utils/index.js";

export default {
  name: "como-usar",
  description: "Guia rápido de como usar o bot e jogar todos os jogos do grupo",
  commands: ["comousar", "como-usar", "comojogar", "tutorial", "guia"],
  usage: `${PREFIX}comousar`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply, sendSuccessReact }) => {
    await sendSuccessReact();
    const p = getPrefix(remoteJid);

    const text = `╭━━⪩ 📖 COMO USAR O BOT & OS JOGOS ⪨━━${readMore()}
▢
▢ • ${BOT_NAME} • Club Casalzaum
▢ • Prefixo atual: *${p}*
▢
╰━━─「✨」─━━

╭━━⪩ 1️⃣ REGRAS BÁSICAS DO BOT ⪨━━
▢
▢ • Todo comando começa com *${p}* (sem espaço depois).
▢   Ex.: *${p}menu*, *${p}jogos*, *${p}eununca*
▢ • Para interagir com alguém, marque com *@* ou responda a mensagem dela.
▢   Ex.: *${p}desafiohot @usuario* | *${p}shippar @user1 @user2*
▢ • Para figurinhas, efeitos ou IA com foto: envie ou responda uma imagem com o comando.
▢   Ex.: responda uma foto com *${p}sticker* ou *${p}gpt6 o que tem nessa foto?*
▢
╰━━─「🤖」─━━

╭━━⪩ 2️⃣ COMO JOGAR OS JOGOS +18 & GRUPO ⪨━━
▢
▢ • *Jogos de votação / reação:*
▢   Digite *${p}eununca*, *${p}faria* ou *${p}voceprefere* e o grupo vota reagindo com emojis na mensagem!
▢ • *Jogos de desafio e sorteio:*
▢   Digite *${p}vod* (ou *${p}verdade* / *${p}desafio*), *${p}roleta*, *${p}fetiche*, *${p}dadoerotico* ou *${p}garrafahot*.
▢   Os jogos têm *baralho anti-repetição*: não repetem pergunta seguida!
▢ • *Jogos em turnos no chat:*
▢   *${p}forca* (chute uma letra: *${p}forca a*), *${p}velha* (escolha casa 1-9: *${p}velha 5*), *${p}quiz* (responda A, B, C ou D), *${p}adivinhe 42* e *${p}ppt pedra*.
▢ • *Cassino (100% gratuito):*
▢   *${p}cassino*, *${p}roleta-cassino vermelho 50* e *${p}raspadinha*.
▢
╰━━─「🎮」─━━

╭━━⪩ 3️⃣ IA, VOZES & DOWNLOADS ⪨━━
▢
▢ • *Perguntar pra IA:* *${p}gpt6*, *${p}deepseek41*, *${p}glm*, *${p}qwen* ou *${p}gemini* + sua pergunta.
▢ • *Criar imagens por IA:* *${p}recraft2* ou *${p}hyimage* + descrição.
▢ • *Áudio com voz de famoso:* *${p}vozneymar*, *${p}voznascimento*, *${p}vozgoku*, *${p}vozisabela*, *${p}vozlula* ou *${p}vozbolsonaro* + texto.
▢ • *Baixar vídeos/músicas:* *${p}play-audio nome*, *${p}tik-tok link*, *${p}instagram link*.
▢
╰━━─「🚀」─━━

💡 *Atalhos:* Digite *${p}menu* para ver tudo ou *${p}jogos* para ir direto pra aba de jogos! 🥂`;

    await sendReply(text);
  },
};
