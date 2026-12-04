import { PREFIX } from "../../../config.js";

const CATEGORIAS_BOLA8 = {
  positiva: {
    label: "🟢 VEREDITO POSITIVO",
    react: "✨",
    minPct: 76,
    maxPct: 99,
    respostas: [
      "Sim, com certeza absoluta! Pode apostar sem medo! ✨",
      "Sem dúvidas! Os astros e a energia do grupo dizem que SIM! 🌟",
      "Tudo indica que sim — prepare-se para se surpreender! 🥂",
      "Sinal verde total! Só vai que o momento é todo seu. 🚀",
      "Com certeza! Mas só depende de você dar o primeiro passo. 😉",
      "A resposta é um SIM bem grande. Confia no taco! 🎯",
      "As probabilidades estão absurdamente a seu favor hoje! 🍀",
      "Pode comemorar antes da hora: vai dar bom demais! 🎉",
      "O universo já assinou embaixo. É dentro! ✅",
      "100% confirmado pelo Oráculo. Não amarela na hora H! ⚡",
    ],
  },
  quente: {
    label: "🔥 CLIMA QUENTE",
    react: "🔥",
    minPct: 82,
    maxPct: 100,
    respostas: [
      "Sim! Vai rolar uma química difícil de controlar... 💘",
      "O clima já esquentou só de você perguntar. Vai com tudo! 🔥",
      "A Bola 8 até suou aqui... a resposta é SIM e sem moderação! 😈",
      "Tem desejo reprimido nessa história, viu? Basta uma mensagem! 👀",
      "Vai render assunto no privado ainda hoje... anota aí! 😏",
      "Chance altíssima de perder o juízo (no bom sentido)! 💋",
      "Não só vai rolar como vai pedir bis! 🥂🔥",
      "A tensão já existe, só falta alguém ter atitude! 😉",
    ],
  },
  misteriosa: {
    label: "🔮 MISTÉRIO DO ORÁCULO",
    react: "🔮",
    minPct: 42,
    maxPct: 68,
    respostas: [
      "O universo pede calma... a resposta vai aparecer quando você menos esperar. 🔮",
      "Melhor eu não revelar agora no grupo, senão entrega o jogo... 👀",
      "Depende exclusivamente da sua pegada e da sua atitude! 🎲",
      "50% de chance de dar muito certo, 50% de virar história pra contar! ⚖️",
      "Os sinais estão embaralhados... pergunte de novo com mais vontade! 🌀",
      "Tem gente envolvida que ainda não se decidiu. Aguarde o próximo capítulo! ⏳",
      "Talvez sim, talvez não... mas que tem caroço nesse angu, tem! 🕵️",
      "Se eu responder isso em voz alta aqui no grupo, dá confusão! 🤭",
      "A resposta está bem na sua frente, você que está fingindo que não vê. 👁️",
    ],
  },
  negativa: {
    label: "🔴 SINCERÃO DA BOLA 8",
    react: "💀",
    minPct: 2,
    maxPct: 29,
    respostas: [
      "Minhas fontes cósmicas dizem claramente que NÃO. ❌",
      "Corre que é cilada, Bino! A chance de frustração é gigante. 😅",
      "Nem perde seu tempo... muda de estratégia urgente! 🧐",
      "Hoje não, Faro! As chances estão praticamente zeradas. 💨",
      "A Bola 8 aconselha: supera e parte pra próxima! 💀",
      "Péssima ideia. Respira fundo, bebe uma água e esquece isso! 🧊",
      "Nem fazendo simpatia isso aí vira realidade agora. 🙅‍♂️",
      "O Oráculo riu com respeito... mas a resposta é NÃO! 😬",
      "Insistir nisso dá azar de 7 dias sem contatinho. Desiste! 🚫",
    ],
  },
};

const RESPOSTAS_TEMATICAS = {
  romance: [
    { categoria: "quente", texto: "Tem alguém lendo isso agora e torcendo pra ser verdade... 😏🔥" },
    { categoria: "quente", texto: "Se mandar um 'oi sumido(a)' hoje, a resposta vem rápida! 💘" },
    { categoria: "positiva", texto: "Esse match tem futuro, só para de fazer doce! ✨" },
    { categoria: "negativa", texto: "Amor próprio mandou lembranças! Sai dessa roubada! 💀" },
    { categoria: "misteriosa", texto: "A vontade é recíproca, mas o orgulho dos dois tá empatando! 👀" },
  ],
  grana: [
    { categoria: "positiva", texto: "Cheiro de Pix caindo na conta em breve! Fica esperto(a)! 💸✨" },
    { categoria: "positiva", texto: "A maré virou: oportunidade boa batendo na porta! 🤑" },
    { categoria: "negativa", texto: "Segura o cartão! O momento pede economia, não loucura! 💳🚫" },
    { categoria: "misteriosa", texto: "O dinheiro vem, mas vai exigir correria dobrada essa semana! 📈" },
  ],
  grupo: [
    { categoria: "misteriosa", texto: "O grupo sabe de coisas que até a Bola 8 duvida... 👀🔮" },
    { categoria: "quente", texto: "Fofoca confirmada nos bastidores! Só falta dar nome aos bois! 🔥" },
    { categoria: "negativa", texto: "Fake news pura! Estão tentando plantar discórdia no grupo! 🛑" },
  ],
};

const EXEMPLOS_PERGUNTAS = [
  "vou ganhar um beijo inesperado esse fim de semana?",
  "alguém desse grupo tem crush secreto em mim?",
  "vai cair um Pix surpresa na minha conta hoje?",
  "devo mandar mensagem ou deixar pra lá?",
];

// Histórico anti-repetição por chat (evita repetir as últimas respostas seguidas)
const historicoPorChat = new Map();
const MAX_HISTORICO_POR_CHAT = 12;
const MAX_CHATS_CACHE = 100;

function detectarTema(pergunta) {
  if (/\b(amor|beij\w*|ficar|date|casal|crush|ex|cama|pegar|pegad\w*|trans\w*|paix\w*|contatinho|ci[uú]m\w*|trai\w*|namor\w*|casar|tes[aã]o)\b/i.test(pergunta)) {
    return "romance";
  }
  if (/\b(pix|dinheiro|rico|rica|ganhar|apost\w*|mega|sorte|emprego|trampo|venda\w*|lucr\w*|grana|boleto|sal[aá]rio)\b/i.test(pergunta)) {
    return "grana";
  }
  if (/\b(grupo|adm|admin|ban|treta|fofoca|mentir\w*|verdade|segredo|stalk\w*)\b/i.test(pergunta)) {
    return "grupo";
  }
  return null;
}

function montarPoolCandidatos(tema) {
  const pool = [];

  for (const [chave, cfg] of Object.entries(CATEGORIAS_BOLA8)) {
    // Se não for pergunta picante/romântica, reduz peso da categoria quente para manter coerência
    if (chave === "quente" && tema === "grana") continue;

    for (const texto of cfg.respostas) {
      pool.push({
        categoria: chave,
        label: cfg.label,
        react: cfg.react,
        minPct: cfg.minPct,
        maxPct: cfg.maxPct,
        texto,
      });
    }
  }

  if (tema && RESPOSTAS_TEMATICAS[tema]) {
    for (const extra of RESPOSTAS_TEMATICAS[tema]) {
      const base = CATEGORIAS_BOLA8[extra.categoria];
      // Peso duplo para respostas temáticas quando o assunto bate
      for (let i = 0; i < 2; i++) {
        pool.push({
          categoria: extra.categoria,
          label: base.label,
          react: base.react,
          minPct: base.minPct,
          maxPct: base.maxPct,
          texto: extra.texto,
        });
      }
    }
  }

  return pool;
}

function sortearSemRepetir(chatKey, pool) {
  const recentes = historicoPorChat.get(chatKey) || [];
  const disponiveis = pool.filter((item) => !recentes.includes(item.texto));
  const listaFinal = disponiveis.length > 0 ? disponiveis : pool;

  const escolhido = listaFinal[Math.floor(Math.random() * listaFinal.length)];

  const novoHistorico = [...recentes, escolhido.texto].slice(-MAX_HISTORICO_POR_CHAT);
  if (!historicoPorChat.has(chatKey) && historicoPorChat.size >= MAX_CHATS_CACHE) {
    const oldestKey = historicoPorChat.keys().next().value;
    historicoPorChat.delete(oldestKey);
  }
  historicoPorChat.set(chatKey, novoHistorico);

  return escolhido;
}

function gerarBarraCerteza(min, max) {
  const pct = Math.floor(Math.random() * (max - min + 1)) + min;
  const blocosCheios = Math.round(pct / 10);
  const barra = "▰".repeat(blocosCheios) + "▱".repeat(10 - blocosCheios);
  return { pct, barra };
}

function formatarPergunta(texto) {
  const limpo = texto.replace(/\s+/g, " ").trim();
  return limpo.endsWith("?") ? limpo : `${limpo}?`;
}

export default {
  name: "bola8",
  description: "A clássica Bola 8 Mágica responde qualquer pergunta com veredito, energia e sinceridade",
  commands: ["bola8", "8ball", "oraculo", "prever"],
  usage: `${PREFIX}bola8 [sua pergunta]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    fullArgs,
    isReply,
    replyText,
    remoteJid,
    webMessage,
    sendReply,
    sendReact,
    pushName,
  }) => {
    const textoDigitado = (fullArgs || args.join(" ")).trim();
    const perguntaBruta = textoDigitado || (isReply && replyText ? replyText.trim() : "");

    if (!perguntaBruta) {
      const exemplo = EXEMPLOS_PERGUNTAS[Math.floor(Math.random() * EXEMPLOS_PERGUNTAS.length)];
      return sendReply(
        `🎱 *ORÁCULO DA BOLA 8 MÁGICA*\n\n` +
        `Faça uma pergunta direta (ou responda a mensagem de alguém com *${PREFIX}bola8*)!\n\n` +
        `💡 *Exemplo:* _${PREFIX}bola8 ${exemplo}_`
      );
    }

    const tema = detectarTema(perguntaBruta);
    const pool = montarPoolCandidatos(tema);
    const sorteado = sortearSemRepetir(remoteJid || "global", pool);
    const { pct, barra } = gerarBarraCerteza(sorteado.minPct, sorteado.maxPct);

    await sendReact(sorteado.react);

    const autor = webMessage?.pushName?.trim() || pushName || "Membro curioso";
    const perguntaFormatada = formatarPergunta(perguntaBruta);
    const mentions =
      webMessage?.message?.extendedTextMessage?.contextInfo?.mentionedJid || undefined;

    return sendReply(
      `🎱 *ORÁCULO DA BOLA 8 MÁGICA* 🔮\n` +
      `━━━━━━━━━━━━━━━━━━━\n` +
      `👤 *Consultante:* ${autor}\n` +
      `❓ *Pergunta:* _"${perguntaFormatada}"_\n\n` +
      `${sorteado.label}\n` +
      `👉 *${sorteado.texto}*\n\n` +
      `⚡ *Vibração:* ${barra} *${pct}%*`,
      mentions
    );
  },
};
