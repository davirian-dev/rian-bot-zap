import { PREFIX } from "../../../config.js";
import { isOptedOutFromGames } from "../../../services/gameOptOut.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { isGroup } from "../../../utils/index.js";

const PRENDAS_DUELO = [
  "Divulgar o @ ou link do vencedor agora no grupo com um elogio sincero! 📣🔥",
  "Mandar um elogio bem criativo para o vencedor no chat! 💬✨",
  "Pagar um drink simbólico pro vencedor no próximo encontro! 🥂",
  "Dar nota 10 e recomendar o perfil do vencedor para uma collab! 🎬🤝",
  "Puxar a próxima rodada de `!quizliberal` ou `!eununca` no grupo! 🎲",
  "Mandar um áudio de 3 segundos reconhecendo que perdeu o duelo! 🎙️😈",
  "Mandar uma cantada caprichada para o vencedor usando `!cantada`! 💘",
  "Contar para o grupo qual foi a melhor resenha que já viveu no Club! 🥂",
  "Girar a roleta de prendas (`!roleta prenda`) na sequência! 🎰",
  "Escolher 3 emojis que definem a vibe do vencedor hoje! ✨🔥",
  "Indicar uma música perfeita para esquentar o clima no quarto! 🎶😈",
  "Fazer uma pergunta picante para o vencedor responder no chat! 🌶️",
  "Puxar uma votação no grupo com `!faria` ou `!voceprefere`! 🗳️",
  "Mandar uma figurinha reagindo à própria derrota! 😂",
  "Confessar uma curiosidade ou fetiche leve que quase ninguém sabe! 🤫",
  "Chamar o vencedor de 'Chefe da Rodada' nas próximas 3 mensagens! 👑",
  "Dar 3 motivos pelos quais o vencedor merece respeito no grupo! 🔥",
  "Desafiar outra pessoa do grupo para um novo `!duelo` agora! ⚔️",
  "Rolar o `!dadoerotico` e aceitar a zoação do grupo com o resultado! 🎲",
  "Mandar um 'boa noite' ou 'salve' caprichado em áudio pro grupo! 🎙️",
  "Avaliar de 0 a 10 a própria sorte hoje e justificar em 1 frase! 🍀",
  "Sugerir um tema quente para a próxima enquete do grupo! 💡🔥",
  "Mandar um brinde virtual dedicando a rodada ao vencedor! 🍾",
  "Revelar qual é o seu drink favorito para um encontro a dois! 🍸"
];

export default {
  name: "duelo",
  description:
    "Duelo rápido de sorte contra outro membro do grupo com prenda leve para o perdedor",
  commands: ["duelo", "desafiar", "x1"],
  usage: `${PREFIX}duelo @usuario`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    remoteJid,
    userLid,
    mentions,
    isReply,
    replyJid,
    sendErrorReply,
    sendText,
    sendReact,
  }) => {
    if (!isGroup(remoteJid)) {
      return await sendErrorReply("Este comando só pode ser usado em grupos.");
    }

    const opponent = mentions?.[0] || (isReply && replyJid ? replyJid : null);
    if (!opponent || opponent === userLid) {
      return await sendErrorReply(
        `⚔️ Marque ou responda alguém para duelar!\nExemplo: *${PREFIX}duelo @usuario*`
      );
    }

    if (isOptedOutFromGames(opponent)) {
      return await sendErrorReply(
        "🛡️ Este membro desativou jogos (`!jogos off`) e está aqui focado em networking."
      );
    }

    const roll1 = Math.floor(Math.random() * 100) + 1;
    let roll2 = Math.floor(Math.random() * 100) + 1;
    if (roll2 === roll1) roll2 = roll1 === 100 ? 99 : roll1 + 1;

    const winner = roll1 > roll2 ? userLid : opponent;
    const loser = roll1 > roll2 ? opponent : userLid;
    const prenda = drawFromDeck(remoteJid, "duelo-prenda", PRENDAS_DUELO);

    await sendReact("⚔️");
    await sendText(
      `⚔️ *DUELO DO CLUB CASALZAUM!* 🔥\n\n` +
      `🎲 @${userLid.split("@")[0]} tirou *${roll1}*\n` +
      `🎲 @${opponent.split("@")[0]} tirou *${roll2}*\n\n` +
      `🏆 *Vencedor:* @${winner.split("@")[0]}\n` +
      `😅 *Perdedor:* @${loser.split("@")[0]}\n\n` +
      `🎯 *Prenda leve:*\n👉 _"${prenda}"_`,
      [userLid, opponent]
    );
  },
};
