import { PREFIX } from "../../../config.js";
import { fetchAnimeReactionMp4 } from "../../../services/animeReactions.js";
import { onlyNumbers, removeFileIfExists } from "../../../utils/index.js";

const REACTIONS = [
  {
    endpoint: "bite",
    aliases: ["morderanime", "bite"],
    solo: (u) => `@${u} está querendo morder alguém! 😈🦷`,
    pair: (u, t) => `@${u} deu uma mordida em @${t}! 😈🦷`,
  },
  {
    endpoint: "blush",
    aliases: ["corar", "envergonhar", "blush"],
    solo: (u) => `@${u} ficou todo(a) envergonhado(a)! 😳✨`,
    pair: (u, t) => `@${u} ficou vermelho(a) por causa de @${t}! 😳💘`,
  },
  {
    endpoint: "bonk",
    aliases: ["bonk", "pauladinha"],
    solo: (u) => `@${u} deu um bonk no ar! 🔨😂`,
    pair: (u, t) => `@${u} deu um BONK em @${t}! Sem safadeza fora de hora! 🔨😂`,
  },
  {
    endpoint: "bully",
    aliases: ["bully", "zoar"],
    solo: (u) => `@${u} está no modo zoeira hoje! 😏`,
    pair: (u, t) => `@${u} está provocando @${t}! 😏🔥`,
  },
  {
    endpoint: "cringe",
    aliases: ["cringe", "vergonha"],
    solo: (u) => `@${u} sentiu vergonha alheia disso aí... 😬`,
    pair: (u, t) => `@${u} achou @${t} super cringe! 😬💀`,
  },
  {
    endpoint: "cry",
    aliases: ["chorar", "cry"],
    solo: (u) => `@${u} caiu no choro... alguém dá um abraço! 😭💔`,
    pair: (u, t) => `@${u} está chorando no ombro de @${t}! 😭`,
  },
  {
    endpoint: "cuddle",
    aliases: ["cafune", "aconchegar", "cuddle"],
    solo: (u) => `@${u} está carente querendo um cafuné! 🥺💞`,
    pair: (u, t) => `@${u} se aconchegou bem coladinho em @${t}! 🥺💞`,
  },
  {
    endpoint: "dance",
    aliases: ["dancar", "dance"],
    solo: (u) => `@${u} soltou o passinho no grupo! 💃🕺🔥`,
    pair: (u, t) => `@${u} puxou @${t} pra dançar! 💃🕺✨`,
  },
  {
    endpoint: "glomp",
    aliases: ["glomp", "pular"],
    solo: (u) => `@${u} saiu pulando de alegria! 🤩`,
    pair: (u, t) => `@${u} pulou no pescoço de @${t} com tudo! 🤗💥`,
  },
  {
    endpoint: "handhold",
    aliases: ["maosdadas", "handhold"],
    solo: (u) => `@${u} quer andar de mãos dadas! 🤝💘`,
    pair: (u, t) => `@${u} segurou a mão de @${t} bem forte! 🤝💘`,
  },
  {
    endpoint: "happy",
    aliases: ["feliz", "happy"],
    solo: (u) => `@${u} está radiante de felicidade! 😄✨`,
    pair: (u, t) => `@${u} ficou super feliz com @${t}! 😄💛`,
  },
  {
    endpoint: "highfive",
    aliases: ["tocaai", "highfive"],
    solo: (u) => `@${u} pediu um toca aí no grupo! 🙌`,
    pair: (u, t) => `@${u} mandou um toca aí brabo com @${t}! 🙌🔥`,
  },
  {
    endpoint: "hug",
    aliases: ["abracoanime"],
    solo: (u) => `@${u} mandou um abraço virtual pro grupo! 🤗`,
    pair: (u, t) => `@${u} deu um abraço apertado em @${t}! 🤗💖`,
  },
  {
    endpoint: "kick",
    aliases: ["chutar", "chuteanime"],
    solo: (u) => `@${u} mandou uma voadora no vento! 🦵💥`,
    pair: (u, t) => `@${u} deu um chute certeiro em @${t}! 🦵💥`,
  },
  {
    endpoint: "kill",
    aliases: ["mataranime"],
    solo: (u) => `@${u} está com sede de caos hoje! ⚔️😈`,
    pair: (u, t) => `@${u} acabou com @${t} no estilo anime! ⚔️💥`,
  },
  {
    endpoint: "kiss",
    aliases: ["beijoanime"],
    solo: (u) => `@${u} mandou um beijo pro grupo todo! 💋`,
    pair: (u, t) => `@${u} deu um beijo de cinema em @${t}! 💋✨`,
  },
  {
    endpoint: "lick",
    aliases: ["lamber", "lick"],
    solo: (u) => `@${u} passou a língua nos lábios... 👀👅`,
    pair: (u, t) => `@${u} deu uma lambida atrevida em @${t}! 👅😈`,
  },
  {
    endpoint: "nom",
    aliases: ["nom", "nhac"],
    solo: (u) => `@${u} está comendo igual doido(a)! 🍔😋`,
    pair: (u, t) => `@${u} deu um nhac em @${t}! 😋`,
  },
  {
    endpoint: "pat",
    aliases: ["tapinha", "carinho", "pat"],
    solo: (u) => `@${u} está merecendo um carinho na cabeça! 🥰`,
    pair: (u, t) => `@${u} fez um carinho na cabeça de @${t}! 🥰✨`,
  },
  {
    endpoint: "poke",
    aliases: ["cutucar", "poke"],
    solo: (u) => `@${u} está cutucando pra ver quem responde! 👉👀`,
    pair: (u, t) => `@${u} cutucou @${t} — ei, presta atenção! 👉😄`,
  },
  {
    endpoint: "slap",
    aliases: ["tapaanime"],
    solo: (u) => `@${u} está distribuindo tapa hoje! 👋💥`,
    pair: (u, t) => `@${u} deu um tapão de anime em @${t}! 👋💥`,
  },
  {
    endpoint: "smile",
    aliases: ["sorrir", "smile"],
    solo: (u) => `@${u} abriu aquele sorrisão! 😊✨`,
    pair: (u, t) => `@${u} deu um sorriso bobo pra @${t}! 😊💘`,
  },
  {
    endpoint: "smug",
    aliases: ["smug", "convencido"],
    solo: (u) => `@${u} mandou aquele olhar convencido! 😏✨`,
    pair: (u, t) => `@${u} olhou pra @${t} com cara de "eu avisei"! 😏`,
  },
  {
    endpoint: "wave",
    aliases: ["acenar", "wave"],
    solo: (u) => `@${u} deu um oi animado pro grupo! 👋😊`,
    pair: (u, t) => `@${u} acenou para @${t}! 👋✨`,
  },
  {
    endpoint: "wink",
    aliases: ["piscar", "wink"],
    solo: (u) => `@${u} deu aquela piscadinha marota! 😉🔥`,
    pair: (u, t) => `@${u} piscou cheio(a) de segundas intenções pra @${t}! 😉🔥`,
  },
  {
    endpoint: "yeet",
    aliases: ["yeet", "jogarlonge"],
    solo: (u) => `@${u} jogou tudo pro alto! 🚀😂`,
    pair: (u, t) => `@${u} arremessou @${t} pra longe! 🚀😂`,
  },
];

const ALIAS_MAP = new Map();
for (const item of REACTIONS) {
  for (const alias of item.aliases) {
    ALIAS_MAP.set(alias, item);
  }
}

const ALL_COMMANDS = ["reacoes", "reacoesanime", ...ALIAS_MAP.keys()];

export default {
  name: "reacoes-anime",
  description: "26 reações de anime em GIF animado",
  commands: ALL_COMMANDS,
  usage: `${PREFIX}reacoes ou ${PREFIX}tapinha @membro`,
  /**
   * @param {CommandHandleProps} props
   * @returns {Promise<void>}
   */
  handle: async ({
    commandName,
    prefix,
    args,
    isReply,
    replyLid,
    userLid,
    sendReply,
    sendWaitReact,
    sendGifFromFile,
    sendErrorReply,
  }) => {
    const p = prefix || PREFIX;
    const cmd = String(commandName || "").trim().toLowerCase();

    if (cmd === "reacoes" || cmd === "reacoesanime") {
      const lista = REACTIONS.map((r) => `• ${p}${r.aliases[0]}`).join("\n");
      await sendReply(
        `🎭 *26 REAÇÕES DE ANIME (GIF)*\n\n` +
          `Use sozinho, marcando \`@membro\` ou respondendo uma mensagem:\n\n` +
          `${lista}`,
      );
      return;
    }

    const reaction = ALIAS_MAP.get(cmd);
    if (!reaction) {
      await sendErrorReply(`Reação não encontrada. Use ${p}reacoes para ver a lista.`);
      return;
    }

    await sendWaitReact();

    const targetLid = isReply
      ? replyLid
      : args[0] && onlyNumbers(args[0])
        ? `${onlyNumbers(args[0])}@lid`
        : null;

    const userNum = onlyNumbers(userLid);
    const targetNum = targetLid ? onlyNumbers(targetLid) : "";

    const caption = targetNum
      ? reaction.pair(userNum, targetNum)
      : reaction.solo(userNum);

    const mentions = targetLid ? [userLid, targetLid] : [userLid];

    let mp4Path = null;
    try {
      mp4Path = await fetchAnimeReactionMp4(reaction.endpoint);
      await sendGifFromFile(mp4Path, caption, mentions);
    } catch (err) {
      await sendErrorReply(
        `Não consegui carregar o GIF agora (${err?.message || "erro de rede"}). Tente novamente!`,
      );
    } finally {
      if (mp4Path) {
        removeFileIfExists(mp4Path);
      }
    }
  },
};
