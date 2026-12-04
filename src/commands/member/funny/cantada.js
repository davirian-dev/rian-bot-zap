import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const CANTADAS = [
  "Você não é Wi-Fi, mas eu sinto uma conexão surreal entre a gente. 🔥",
  "Se beleza desse cadeia, você já pegaria prisão perpétua com direito a cela VIP no meu coração. 😉",
  "Você tem um mapa? Porque me perdi no brilho desse seu olhar. ✨",
  "Você não é GPS, mas recalculou toda a rota da minha vida desde que apareceu por aqui. 😏",
  "Não sou astronauta, mas quando te vejo sinto que já tô no céu. 🚀",
  "Sua mãe por acaso é uma ostra? Porque você é uma verdadeira pérola rara! 💎",
  "Me chama de tabela periódica e vem ver se rola uma química perfeita entre nós dois. 🧪🔥",
  "Você não é café forte, mas com certeza me tirou o sono hoje. ☕",
  "Se você fosse um sanduíche, seu nome seria X-Princesa/X-Gatão com molho especial de sedução. 🍔🤤",
  "Eu não sou previsão do tempo, mas posso garantir que hoje vai rolar um clima entre nós! ⚡",
  "Você acredita em amor à primeira vista ou eu passo de novo bem devagar? 😏",
  "Não sou fotógrafo, mas já consigo imaginar nós dois juntos num clique perfeito. 📸🔥",
  "Se cada vez que eu pensasse em você caísse uma estrela, o céu já estava apagado. ✨",
  "Você não é Netflix, mas eu passaria a madrugada inteira sem pular nenhuma parte com você. 🍿😈",
  "Desculpa o atraso, é que eu fiquei travado olhando sua foto de perfil. 😍",
  "Não sou bombeiro, mas se a gente se encontrar hoje vai precisar chamar reforço. 🚒🔥",
  "Se charme fosse moeda, você já tinha comprado o grupo inteiro. 💸😏",
  "Tô tentando focar no trabalho, mas sua presença aqui tá sabotando minha concentração. 👀",
  "Você não é música boa, mas não sai da minha cabeça desde ontem. 🎶💘",
  "Avisa o pessoal do grupo que o motivo do meu sorriso hoje tem nome e sobrenome. 😉",
  "Me passa seu contato de emergência? Porque toda vez que você aparece meu coração dispara. 💓",
  "Se eu te chamar pra um drink hoje, você prefere fingir surpresa ou já escolher a roupa? 🍸😈",
  "Você tem licença pra causar esse estrago todo só mandando um 'oi'? 🚨🔥",
  "Não sou advogado, mas defendo que a gente devia testar essa química pessoalmente. ⚖️😏",
  "Se beijo bom fosse crime, eu já estava pronto pra me entregar pra você agora. 💋",
  "Tava tudo calmo até você aparecer e subir a temperatura do ambiente. 🌡️🔥",
  "Não sei o que você faz, mas faz direito — porque já ganhou minha atenção inteira. 👀✨",
  "Se você for metade tão interessante no privado quanto é aqui, eu tô ferrado. 😈",
  "Esquece horóscopo: o único sinal que eu precisava hoje era você online. 🔮💘",
  "Você não é fim de semana, mas já é a melhor parte do meu dia. 🥂",
  "Tô aceitando recomendações de lugar pra gente ir... de preferência onde dê pra conversar bem de perto. 😏🔥",
  "Se olhar matasse, eu já estava rendido desde a primeira mensagem. 🎯",
  "Não sou poeta, mas com você qualquer conversa vira história boa de madrugada. 🌙✨",
  "Prometo que não mordo... a menos que você peça com jeitinho. 😈🔥",
  "Entre todas as notificações do meu celular, a sua é a única que eu abro sorrindo. 📱💘"
];

export default {
  name: "cantada",
  description: "Envia uma cantada infalível, engraçada ou sedutora",
  commands: ["cantada", "xaveco", "flerte", "chavecar"],
  usage: `${PREFIX}cantada [@menção opcional]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, remoteJid, sendReply, sendReact, isReply, replyJid, mentions, pushName }) => {
    await sendReact("💘");
    const cantada = drawFromDeck(remoteJid, "cantada", CANTADAS);

    let alvo = "";
    const mencoes = [];
    if (mentions && mentions.length > 0) {
      alvo = `@${mentions[0].split("@")[0]} `;
      mencoes.push(mentions[0]);
    } else if (isReply && replyJid) {
      alvo = `@${replyJid.split("@")[0]} `;
      mencoes.push(replyJid);
    }

    if (alvo) {
      return sendReply(
        `💘 *LANÇOU A BRABA!* 💘\n\n` +
        `👤 *De:* ${pushName || "Alguém misterioso"}\n` +
        `🎯 *Para:* ${alvo}\n\n` +
        `"${cantada}" 😏🔥`,
        mencoes
      );
    }

    return sendReply(`💘 *CANTADA DO DIA* 😏\n\n"${cantada}"\n\n_Marque alguém usando ${PREFIX}cantada @usuario para mandar direto!_`);
  }
};
