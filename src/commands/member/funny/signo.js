import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const SIGNOS = {
  "aries": {
    nome: "Áries ♈",
    elemento: "Fogo",
    humores: [
      "Fogo puro e sem paciência pra lerdeza",
      "Modo conquista ativado no máximo",
      "Energia elétrica pronta pra puxar o rolê",
      "Sincericídio ligado, mas com charme",
      "Impulsivo(a) e impossível de ignorar"
    ],
    frases: [
      "Hoje você conquista o que quiser, basta não perder a cabeça!",
      "Sua iniciativa vai destravar uma conversa que estava parada há dias.",
      "Canalize esse fogo para algo gostoso em vez de discutir à toa.",
      "Um convite de última hora pode render a melhor história da semana.",
      "Confie no seu instinto — hoje você acerta de primeira!"
    ]
  },
  "touro": {
    nome: "Touro ♉",
    elemento: "Terra",
    humores: [
      "Pensando na próxima refeição ou no próximo descanso",
      "Sensualidade lenta e sem pressa",
      "Focado(a) no conforto, no prazer e no pix",
      "Teimosia nível premium, mas com ótimo gosto",
      "A fim de vinho bom, cama arrumada e zero estresse"
    ],
    frases: [
      "Mantenha o foco nos seus objetivos financeiros e no prazer de viver bem.",
      "Hoje pede qualidade, não quantidade — escolha bem sua companhia.",
      "Um mimo inesperado ou uma boa notícia de grana está no caminho.",
      "Desacelere um pouco: as melhores coisas acontecem sem correria.",
      "Sua calma e presença magnética vão atrair olhares sem esforço."
    ]
  },
  "gemeos": {
    nome: "Gêmeos ♊",
    elemento: "Ar",
    humores: [
      "Falando pelos cotovelos e com mil ideias",
      "Modo flerte inteligente e risada fácil",
      "Curiosidade no talo querendo saber de todas as fofocas",
      "Mudou de ideia três vezes só antes do almoço",
      "Bate-papo viciante que prende qualquer um"
    ],
    frases: [
      "Um papo interessante hoje pode abrir portas inesperadas.",
      "Sua lábia está afiada — aproveite para puxar assunto com quem você quer.",
      "Escolha uma prioridade por vez para não deixar nada pela metade.",
      "Uma mensagem fora de hora vai mudar completamente o rumo da sua noite.",
      "Leveza e bom humor serão seu maior superpoder hoje!"
    ]
  },
  "cancer": {
    nome: "Câncer ♋",
    elemento: "Água",
    humores: [
      "Dengo, carinho ou drama com carinho",
      "Intuição no 220V sentindo tudo no ar",
      "Vontade de ficar agarradinho(a) sem olhar o relógio",
      "Nostálgico(a), mas pronto(a) pra criar memórias novas",
      "Coração aberto, mas só pra quem merece"
    ],
    frases: [
      "Proteja quem você ama, mas lembre-se de cuidar primeiro do seu próprio coração.",
      "Sua intuição está certeira hoje — escute aquele pressentimento.",
      "Um gesto de carinho sincero vai voltar multiplicado pra você.",
      "Deixe o passado no passado e abra espaço para alguém mais interessante.",
      "Clima perfeito para encontros íntimos e conversas profundas."
    ]
  },
  "leao": {
    nome: "Leão ♌",
    elemento: "Fogo",
    humores: [
      "Brilhando mais que o sol do meio-dia",
      "Autoestima lá no teto e merecendo aplauso",
      "Pronto(a) para ser o centro das atenções do grupo",
      "Generoso(a), intenso(a) e zero discreto(a)",
      "Magnetismo puro onde quer que passe"
    ],
    frases: [
      "Você nasceu para se destacar. Não aceite nada menos do que o topo!",
      "Hoje sua presença chama atenção sem você precisar levantar um dedo.",
      "Um elogio sincero vai abrir caminho para uma noite memorável.",
      "Use seu carisma para liderar — o pessoal vai na sua onda.",
      "Confiança é seu melhor acessório hoje: vista e aproveite!"
    ]
  },
  "virgem": {
    nome: "Virgem ♍",
    elemento: "Terra",
    humores: [
      "Notando os mínimos detalhes e organizando o caos",
      "Cara de calmo(a), mente fazendo mil planos",
      "Exigente no nível certo — só aceita coisa bem feita",
      "Discreto(a) por fora, surpreendente quando fecha a porta",
      "Produtivo(a) e pronto(a) para resolver tudo"
    ],
    frases: [
      "A perfeição está na harmonia das coisas simples. Relaxe um pouco!",
      "Você vai perceber um detalhe que todo mundo deixou passar — e sair ganhando.",
      "Permita-se improvisar hoje: nem tudo precisa de planilha!",
      "Um elogio direto de alguém especial vai te deixar sorrindo à toa.",
      "Seu capricho nos detalhes faz toda diferença — inclusive a dois."
    ]
  },
  "libra": {
    nome: "Libra ♎",
    elemento: "Ar",
    humores: [
      "Indeciso(a) entre ser charmoso(a) ou irresistível",
      "Espalhando leveza, flerte e boa energia",
      "Apreciando tudo que é bonito, cheiroso e bem feito",
      "Diplomacia no máximo, mas com segundas intenções",
      "Pronto(a) pra uma noite elegante e bem acompanhada"
    ],
    frases: [
      "Seu charme social vai resolver um conflito que parecia sem saída.",
      "Pare de ficar em cima do muro e diga logo 'sim' para o que você quer!",
      "O clima favorece encontros, novas conexões e boas risadas.",
      "Equilíbrio hoje é saber misturar educação com uma pitada de ousadia.",
      "Alguém está admirando seu jeito de longe — dê um sinal!"
    ]
  },
  "escorpiao": {
    nome: "Escorpião ♏",
    elemento: "Água",
    humores: [
      "Misterioso(a), sedutor(a) e com olhar penetrante",
      "Intensidade 100% — ou é tudo ou não é nada",
      "Guardando segredos que fariam o grupo cair",
      "Detector de mentiras ligado no modo turbo",
      "Clima de provocação lenta e olhar fixo"
    ],
    frases: [
      "Sua intensidade atrai quem você deseja. Use sua intuição certeira hoje.",
      "Um olhar seu vale mais que mil palavras — e hoje vai surtir efeito rápido.",
      "Não entregue tudo de cara: o mistério é o seu melhor tempero.",
      "Noite favorável para paixões fortes e zero superficialidade.",
      "Transforme tensão em prazer e deixe a energia fluir!"
    ]
  },
  "sagitario": {
    nome: "Sagitário ♐",
    elemento: "Fogo",
    humores: [
      "Rindo alto e pronto(a) pra próxima aventura",
      "Zero paciência pra rotina e 100% aberto(a) a novidades",
      "Sincero(a) até demais, mas ninguém consegue ficar bravo",
      "Espírito livre com energia de sexta-feira",
      "Topando qualquer rolê que prometa história boa"
    ],
    frases: [
      "A liberdade é o seu maior tesouro. Aproveite o momento presente!",
      "Uma ideia maluca hoje pode se transformar na melhor experiência do mês.",
      "Seu bom humor contagia e atrai gente interessante pro seu lado.",
      "Saia do roteiro tradicional — a sorte está no improviso!",
      "Novos horizontes e novas companhias estão sorrindo pra você."
    ]
  },
  "capricornio": {
    nome: "Capricórnio ♑",
    elemento: "Terra",
    humores: [
      "Trabalhando ou calculando o próximo lucro",
      "Sério(a) na frente dos outros, intenso(a) no reservado",
      "Foco total nos resultados — sem tempo pra enrolação",
      "Ambição elegante e postura de respeito",
      "Merecendo uma folga de alto nível hoje"
    ],
    frases: [
      "Sua persistência vai dar o retorno merecido muito em breve.",
      "Trabalhe duro, mas lembre de aproveitar as recompensas da vida hoje.",
      "Quem conhece seu lado fora do trabalho sabe o quanto você surpreende.",
      "Uma decisão prática hoje vai economizar tempo e dor de cabeça.",
      "Postura firme e objetivo claro: o dia está nas suas mãos."
    ]
  },
  "aquario": {
    nome: "Aquário ♒",
    elemento: "Ar",
    humores: [
      "Vivendo no ano 3000 com pensamentos únicos",
      "Fora da caixa, livre e imprevisível",
      "Criatividade explodindo em ideias nada óbvias",
      "Desapegado(a) de drama, mas ligado(a) em mente interessante",
      "Quebrando padrões sem pedir licença"
    ],
    frases: [
      "Inove, pense fora da caixa e surpreenda a todos com sua originalidade.",
      "Uma conversa fora do comum vai despertar sua curiosidade hoje.",
      "Não tente se encaixar no padrão — seu diferencial é justamente ser único(a).",
      "Boas conexões surgem hoje em grupos e ambientes criativos.",
      "Siga sua mente livre e experimente algo novo sem culpa!"
    ]
  },
  "peixes": {
    nome: "Peixes ♓",
    elemento: "Água",
    humores: [
      "Sentindo a energia do universo e sonhando acordado(a)",
      "Romântico(a), criativo(a) e cheio(a) de fantasias",
      "Sensibilidade no auge captando a vibe de todo mundo",
      "Flutuando entre música boa e pensamentos secretos",
      "Doce por fora, imaginação sem limites por dentro"
    ],
    frases: [
      "Sua empatia é uma força poderosa. Deixe sua criatividade fluir livremente.",
      "Hoje sua imaginação está fértil — ótimo momento para tirar uma fantasia do papel.",
      "Confie nos sinais sutis: quem presta atenção percebe o que ninguém viu.",
      "Cerque-se de pessoas leves que somam com a sua energia.",
      "Um encontro com boa música e clima envolvente tem tudo para dar certo!"
    ]
  }
};

export default {
  name: "signo",
  description: "Mostra a previsão astrológica e o humor do seu signo",
  commands: ["signo", "astrologia"],
  usage: `${PREFIX}signo [seu signo]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, remoteJid, sendReply, sendReact }) => {
    const input = args[0]?.toLowerCase()?.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    if (!input || !SIGNOS[input]) {
      return sendReply(
        `🔮 *HORÓSCOPO & SIGNOS* 🔮\n\n` +
        `Por favor, informe seu signo para consultar os astros!\n\n` +
        `Exemplo: *${PREFIX}signo leao* ou *${PREFIX}signo escorpiao*\n\n` +
        `_Signos disponíveis:_ Áries, Touro, Gêmeos, Câncer, Leão, Virgem, Libra, Escorpião, Sagitário, Capricórnio, Aquário, Peixes.`
      );
    }

    await sendReact("✨");
    const info = SIGNOS[input];
    const humor = drawFromDeck(remoteJid, `signo-humor-${input}`, info.humores);
    const frase = drawFromDeck(remoteJid, `signo-frase-${input}`, info.frases);
    const sorte = `${Math.floor(Math.random() * 26) + 75}%`;

    return sendReply(
      `🔮 *HORÓSCOPO DO DIA - ${info.nome}* 🔮\n\n` +
      `🔥 *Elemento:* ${info.elemento}\n` +
      `🍀 *Índice de Sorte Hoje:* ${sorte}\n` +
      `🎭 *Vibe / Humor:* ${humor}\n\n` +
      `💬 *Conselho dos Astros:*\n"${frase}" ✨`
    );
  }
};
