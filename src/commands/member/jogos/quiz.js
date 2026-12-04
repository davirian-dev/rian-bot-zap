import { PREFIX } from "../../../config.js";
import { addQuizPoint } from "../../../services/quizRanking.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const QUIZZES = [
  {
    pergunta: "Qual é a capital oficial do Brasil?",
    opcoes: ["A) Rio de Janeiro", "B) São Paulo", "C) Brasília", "D) Salvador"],
    correta: "C",
    explicacao: "Brasília foi inaugurada em 1960 pelo presidente Juscelino Kubitschek."
  },
  {
    pergunta: "Quantos planetas compõem o Sistema Solar atualmente?",
    opcoes: ["A) 7", "B) 8", "C) 9", "D) 10"],
    correta: "B",
    explicacao: "São 8 planetas (Mercúrio, Vênus, Terra, Marte, Júpiter, Saturno, Urano e Netuno). Plutão é planeta anão."
  },
  {
    pergunta: "Qual elemento químico é representado pelo símbolo 'Au'?",
    opcoes: ["A) Prata", "B) Cobre", "C) Ouro", "D) Alumínio"],
    correta: "C",
    explicacao: "Au vem do latim 'Aurum', que significa ouro."
  },
  {
    pergunta: "Em qual continente fica localizado o Egito?",
    opcoes: ["A) Ásia", "B) Europa", "C) África", "D) América"],
    correta: "C",
    explicacao: "O Egito fica no nordeste do continente africano."
  },
  {
    pergunta: "Quem pintou a famosa obra 'Mona Lisa'?",
    opcoes: ["A) Vincent van Gogh", "B) Leonardo da Vinci", "C) Pablo Picasso", "D) Michelangelo"],
    correta: "B",
    explicacao: "Leonardo da Vinci pintou a Mona Lisa no início do século XVI."
  },
  {
    pergunta: "Qual é o maior oceano do planeta Terra?",
    opcoes: ["A) Atlântico", "B) Índico", "C) Pacífico", "D) Ártico"],
    correta: "C",
    explicacao: "O Oceano Pacífico cobre cerca de um terço da superfície da Terra."
  },
  {
    pergunta: "Em que ano o Brasil foi campeão mundial de futebol pela quinta vez (Penta)?",
    opcoes: ["A) 1994", "B) 1998", "C) 2002", "D) 2006"],
    correta: "C",
    explicacao: "Em 2002, na Coreia e Japão, com dois gols de Ronaldo na final contra a Alemanha."
  },
  {
    pergunta: "Qual é o menor país do mundo em território?",
    opcoes: ["A) Mônaco", "B) Vaticano", "C) Malta", "D) San Marino"],
    correta: "B",
    explicacao: "O Vaticano tem apenas cerca de 0,44 km² de área."
  },
  {
    pergunta: "Qual é o nome do primeiro satélite artificial lançado no espaço?",
    opcoes: ["A) Apollo 11", "B) Sputnik 1", "C) Voyager 1", "D) Hubble"],
    correta: "B",
    explicacao: "O Sputnik 1 foi lançado pela União Soviética em 1957."
  },
  {
    pergunta: "Quantos ossos tem aproximadamente o corpo humano adulto?",
    opcoes: ["A) 186", "B) 206", "C) 226", "D) 256"],
    correta: "B",
    explicacao: "Um adulto possui 206 ossos; bebês nascem com cerca de 300 que se fundem."
  },
  {
    pergunta: "Qual é a capital da Bahia?",
    opcoes: ["A) Feira de Santana", "B) Ilhéus", "C) Salvador", "D) Porto Seguro"],
    correta: "C",
    explicacao: "Salvador foi também a primeira capital do Brasil, fundada em 1549."
  },
  {
    pergunta: "Qual gás as plantas absorvem da atmosfera para fazer fotossíntese?",
    opcoes: ["A) Oxigênio", "B) Nitrogênio", "C) Gás Carbônico (CO₂)", "D) Hélio"],
    correta: "C",
    explicacao: "As plantas absorvem CO₂ e liberam oxigênio durante a fotossíntese."
  },
  {
    pergunta: "Quem escreveu o clássico brasileiro 'Dom Casmurro'?",
    opcoes: ["A) José de Alencar", "B) Machado de Assis", "C) Jorge Amado", "D) Clarice Lispector"],
    correta: "B",
    explicacao: "Publicado em 1899 por Machado de Assis, famoso pelo mistério de Capitu."
  },
  {
    pergunta: "Qual é o animal terrestre mais rápido do mundo?",
    opcoes: ["A) Leão", "B) Guepardo (Chita)", "C) Antílope", "D) Cavalo"],
    correta: "B",
    explicacao: "O guepardo pode ultrapassar 100 km/h em corridas curtas."
  },
  {
    pergunta: "Qual vitamina é produzida principalmente quando tomamos sol?",
    opcoes: ["A) Vitamina A", "B) Vitamina C", "C) Vitamina D", "D) Vitamina K"],
    correta: "C",
    explicacao: "A exposição solar estimula a síntese de vitamina D na pele."
  },
  {
    pergunta: "Qual é a moeda oficial do Japão?",
    opcoes: ["A) Yuan", "B) Won", "C) Iene", "D) Dólar"],
    correta: "C",
    explicacao: "A moeda japonesa é o Iene (JPY)."
  },
  {
    pergunta: "Em qual cidade fica o famoso monumento do Cristo Redentor?",
    opcoes: ["A) São Paulo", "B) Belo Horizonte", "C) Rio de Janeiro", "D) Curitiba"],
    correta: "C",
    explicacao: "O Cristo Redentor fica no topo do Morro do Corcovado, no Rio de Janeiro."
  },
  {
    pergunta: "Quantos minutos tem um dia inteiro (24 horas)?",
    opcoes: ["A) 1.240", "B) 1.440", "C) 1.640", "D) 1.840"],
    correta: "B",
    explicacao: "24 horas × 60 minutos = 1.440 minutos."
  },
  {
    pergunta: "Qual é o planeta mais próximo do Sol?",
    opcoes: ["A) Vênus", "B) Marte", "C) Mercúrio", "D) Terra"],
    correta: "C",
    explicacao: "Mercúrio é o primeiro planeta do Sistema Solar, apesar de Vênus ser o mais quente."
  },
  {
    pergunta: "Qual instrumento musical tem 88 teclas na versão padrão?",
    opcoes: ["A) Acordeão", "B) Piano", "C) Órgão", "D) Cravo"],
    correta: "B",
    explicacao: "O piano padrão possui 52 teclas brancas e 36 pretas, totalizando 88."
  },
  {
    pergunta: "Qual país é conhecido como a 'Terra do Sol Nascente'?",
    opcoes: ["A) China", "B) Coreia do Sul", "C) Japão", "D) Tailândia"],
    correta: "C",
    explicacao: "O nome do Japão (Nihon/Nippon) significa literalmente 'origem do sol'."
  },
  {
    pergunta: "Qual é o maior órgão do corpo humano?",
    opcoes: ["A) Fígado", "B) Pulmão", "C) Pele", "D) Intestino"],
    correta: "C",
    explicacao: "A pele é o maior órgão do corpo humano em área e peso."
  },
  {
    pergunta: "Quem foi o primeiro homem a pisar na Lua?",
    opcoes: ["A) Buzz Aldrin", "B) Yuri Gagarin", "C) Neil Armstrong", "D) Michael Collins"],
    correta: "C",
    explicacao: "Neil Armstrong pisou na Lua em 20 de julho de 1969, na missão Apollo 11."
  },
  {
    pergunta: "Qual é o único mamífero capaz de voar naturalmente?",
    opcoes: ["A) Esquilo-voador", "B) Morcego", "C) Ornitorrinco", "D) Pinguim"],
    correta: "B",
    explicacao: "Os morcegos são os únicos mamíferos com voo verdadeiro; esquilos apenas planam."
  },
  {
    pergunta: "Qual bebida é tradicionalmente feita a partir da fermentação da uva?",
    opcoes: ["A) Cerveja", "B) Vinho", "C) Saquê", "D) Rum"],
    correta: "B",
    explicacao: "O vinho é produzido pela fermentação do suco de uva."
  },
  {
    pergunta: "Em que mês é celebrado mundialmente o Mês do Orgulho LGBTQIA+?",
    opcoes: ["A) Maio", "B) Junho", "C) Agosto", "D) Outubro"],
    correta: "B",
    explicacao: "Junho celebra o Orgulho LGBTQIA+ em memória à Revolta de Stonewall (1969)."
  },
  {
    pergunta: "Na cultura pop, quem é a artista brasileira que levou o funk ao palco principal do Coachella?",
    opcoes: ["A) Ivete Sangalo", "B) Anitta", "C) Ludmilla", "D) Pabllo Vittar"],
    correta: "B",
    explicacao: "Anitta se apresentou no palco principal do Coachella em 2022 (e Pabllo Vittar também brilhou no festival!)."
  },
  {
    pergunta: "O que significa a sigla 'SFS' no networking de criadores de conteúdo?",
    opcoes: ["A) Só Fotos Semanais", "B) Share For Share (troca de divulgação)", "C) Sistema Fechado de Seguidores", "D) Sorteio Final de Semana"],
    correta: "B",
    explicacao: "SFS ('Share for Share') é a troca mútua de divulgação entre perfis de criadores."
  },
  {
    pergunta: "Na comunidade LGBTQIA+, o que significa o termo 'Não-binário'?",
    opcoes: [
      "A) Pessoa que não usa redes sociais",
      "B) Identidade de gênero que não se limita exclusivamente ao masculino ou feminino",
      "C) Alguém que só faz collabs solo",
      "D) Quem não gosta de festas"
    ],
    correta: "B",
    explicacao: "Pessoas não-binárias vivenciam o gênero fora do padrão estritamente binário homem/mulher."
  },
  {
    pergunta: "Qual série famosa popularizou a cultura ballroom e o voguing mundialmente?",
    opcoes: ["A) Pose", "B) Friends", "C) Breaking Bad", "D) Dark"],
    correta: "A",
    explicacao: "Pose (FX) celebrou a cultura ballroom de Nova York nos anos 80/90 com elenco majoritariamente trans."
  }
];

// Quiz ativo por grupo/chat: Map<remoteJid, { questao, respondido }>
const quizzesAtivos = new Map();

export default {
  name: "quiz",
  description: "Pergunta de conhecimentos gerais para responder no grupo",
  commands: ["quiz", "trivia", "pergunta"],
  usage: `${PREFIX}quiz [A, B, C ou D para responder]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, sendReply, sendReact, remoteJid, userLid, pushName }) => {
    const resposta = args[0]?.toUpperCase()?.trim();

    // Se estiver respondendo
    if (resposta && ["A", "B", "C", "D"].includes(resposta)) {
      const quizAtual = quizzesAtivos.get(remoteJid);
      if (!quizAtual) {
        return sendReply(`⚠️ Não há nenhum quiz ativo no momento! Digite *${PREFIX}quiz* para gerar uma nova pergunta.`);
      }

      quizzesAtivos.delete(remoteJid);

      if (resposta === quizAtual.correta) {
        const pts = addQuizPoint(remoteJid, userLid, pushName);
        await sendReact("🏆");
        return sendReply(
          `🎉 *RESPOSTA CORRETA, ${pushName || "Membro"}!* 👏🧠\n\n` +
          `A alternativa correta é mesmo a letra *(${quizAtual.correta})*.\n` +
          `🏅 *Seus pontos na semana:* ${pts} (veja *${PREFIX}rankquiz*)\n` +
          `📚 *Curiosidade:* ${quizAtual.explicacao}\n\n` +
          `Para o próximo desafio: *${PREFIX}quiz*`
        );
      } else {
        await sendReact("❌");
        return sendReply(
          `❌ *RESPOSTA INCORRETA!* 😅\n\n` +
          `Você escolheu a letra (${resposta}), mas a correta era *(${quizAtual.correta})*.\n` +
          `📚 *Curiosidade:* ${quizAtual.explicacao}\n\n` +
          `Para tentar outra: *${PREFIX}quiz*`
        );
      }
    }

    // Iniciar novo quiz
    const questao = drawFromDeck(remoteJid, "quiz", QUIZZES);
    quizzesAtivos.set(remoteJid, questao);

    await sendReact("🧠");

    return sendReply(
      `🧠 *DESAFIO DO QUIZ* 💡\n\n` +
      `❓ *Pergunta:*\n_${questao.pergunta}_\n\n` +
      `${questao.opcoes.join("\n")}\n\n` +
      `👉 Para responder, digite:\n` +
      `*${PREFIX}quiz A*, *${PREFIX}quiz B*, *${PREFIX}quiz C* ou *${PREFIX}quiz D*`
    );
  }
};
