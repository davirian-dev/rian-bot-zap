import { PREFIX } from "../../../config.js";
import { addQuizPoint } from "../../../services/quizRanking.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const QUIZZES_LIBERAIS = [
  {
    pergunta: "Em uma casa de swing ou festa liberal, o que significa a regra 'Não é Não' na prática?",
    opcoes: [
      "A) Só vale se a pessoa disser 'não' três vezes",
      "B) Qualquer recusa encerra a abordagem na hora, sem insistência",
      "C) Só casais podem dizer não",
      "D) Não se aplica se a pessoa estiver dançando"
    ],
    correta: "B",
    explicacao: "No meio liberal, consentimento é lei: recusou uma vez, recua com educação na hora."
  },
  {
    pergunta: "Você reconhece alguém do trabalho ou conhecido em uma festa liberal. Qual é a postura correta?",
    opcoes: [
      "A) Tirar foto discreta pra provar depois",
      "B) Contar no grupo da firma no dia seguinte",
      "C) Manter sigilo absoluto e só cumprimentar se a pessoa der abertura",
      "D) Marcar a pessoa nas redes sociais"
    ],
    correta: "C",
    explicacao: "Sigilo é o pilar nº 1 do meio liberal. O que acontece na festa fica na festa."
  },
  {
    pergunta: "O que significa 'Single' (ou 'Solteiro') no vocabulário do meio liberal?",
    opcoes: [
      "A) Uma pessoa que vai sozinha, sem parceiro(a) fixo(a)",
      "B) Um casal que só fica junto",
      "C) Alguém que nunca foi a uma festa",
      "D) Quem só bebe água na festa"
    ],
    correta: "A",
    explicacao: "Single é quem participa desacompanhado(a) — geralmente com regras específicas de entrada e abordagem."
  },
  {
    pergunta: "Em uma troca de casais (swing), é obrigatório que os dois casais façam tudo juntos no mesmo quarto?",
    opcoes: [
      "A) Sim, sempre",
      "B) Não — existe troca no mesmo ambiente e troca separada, conforme o combinado",
      "C) Só se for a primeira vez",
      "D) É proibido ficar no mesmo quarto"
    ],
    correta: "B",
    explicacao: "Cada casal define seus limites antes: mesma cama, quartos separados ou só voyeurismo."
  },
  {
    pergunta: "Qual é o maior erro de um 'Single' masculino ao chegar em um casal no meio liberal?",
    opcoes: [
      "A) Puxar papo com educação primeiro",
      "B) Ignorar o homem do casal e já ir tocando ou falando só com a mulher",
      "C) Respeitar o espaço do casal",
      "D) Esperar um sinal ou convite"
    ],
    correta: "B",
    explicacao: "Abordar só a mulher ignorando o parceiro ou tocar sem permissão é falta grave de etiqueta liberal."
  },
  {
    pergunta: "O que significa 'Soft Swing'?",
    opcoes: [
      "A) Troca completa com penetração",
      "B) Carícias, beijos e preliminares sem penetração entre os trocados",
      "C) Apenas conversar no bar",
      "D) Festa de música eletrônica"
    ],
    correta: "B",
    explicacao: "No Soft Swing há pegação, beijos e carícias, mas sem penetração fora do próprio casal."
  },
  {
    pergunta: "Sobre preservativo no meio liberal, qual é o padrão esperado?",
    opcoes: [
      "A) Opcional se a pessoa parecer saudável",
      "B) Uso obrigatório com terceiros, sem negociação",
      "C) Só usa se o dono da festa mandar",
      "D) Não precisa no primeiro encontro"
    ],
    correta: "B",
    explicacao: "Segurança e saúde vêm antes de qualquer tesão: preservativo com terceiros é regra básica."
  },
  {
    pergunta: "O que significa 'Unicórnio' no meio liberal?",
    opcoes: [
      "A) Um homem solteiro muito rico",
      "B) Uma mulher bissexual que se envolve com um casal",
      "C) Um casal que nunca briga",
      "D) Uma fantasia de carnaval"
    ],
    correta: "B",
    explicacao: "Chama-se 'unicórnio' a mulher bi disposta a curtir um ménage com um casal — por ser rara e muito procurada."
  },
  {
    pergunta: "Se durante o ato um dos parceiros do casal travar ou quiser parar na hora, o que deve acontecer?",
    opcoes: [
      "A) Continuar até todo mundo terminar",
      "B) Parar imediatamente, sem cobrança nem climão",
      "C) Brigar na frente dos outros",
      "D) Fingir que não ouviu"
    ],
    correta: "B",
    explicacao: "Qualquer pessoa tem o direito de puxar o freio a qualquer segundo. Respeito vem sempre em primeiro lugar."
  },
  {
    pergunta: "Por que grupos sérios do meio liberal proíbem prints e gravações sem autorização?",
    opcoes: [
      "A) Para economizar memória do celular",
      "B) Para proteger a privacidade, imagem e segurança dos membros",
      "C) Porque o WhatsApp não deixa",
      "D) Só para admins poderem postar"
    ],
    correta: "B",
    explicacao: "Vazar foto ou conversa destrói a confiança do grupo e expõe pessoas reais."
  },
  {
    pergunta: "O que é 'Cuckold' no meio liberal?",
    opcoes: [
      "A) Um tipo de drink",
      "B) Fetiche em que o parceiro sente prazer ao ver ou saber da parceira com outro",
      "C) Festa só para solteiros",
      "D) Proibição de entrar no quarto"
    ],
    correta: "B",
    explicacao: "Cuckold é o fetiche consensual em ver/imaginar a parceira com outra pessoa, com acordo prévio do casal."
  },
  {
    pergunta: "Qual é a diferença entre 'Relacionamento Aberto' e 'Swing'?",
    opcoes: [
      "A) Nenhuma, são exatamente a mesma coisa",
      "B) No swing o casal costuma curtir junto; no aberto cada um pode sair sozinho também",
      "C) Swing é só online",
      "D) Relacionamento aberto proíbe beijo"
    ],
    correta: "B",
    explicacao: "No swing a vivência é em casal (juntos); no relacionamento aberto há liberdade individual combinada."
  },
  {
    pergunta: "Em um grupo liberal de WhatsApp, mandar foto íntima explícita no PV de alguém sem pedir antes é:",
    opcoes: [
      "A) Normal e bem-vindo",
      "B) Desrespeitoso e passível de banimento",
      "C) Obrigatório para se apresentar",
      "D) Sinal de educação"
    ],
    correta: "B",
    explicacao: "PV não é terra sem lei: mandar foto íntima sem consentimento é assédio e gera banimento."
  },
  {
    pergunta: "O que significa 'Voyeur' no meio liberal?",
    opcoes: [
      "A) Quem gosta de assistir outras pessoas/casais se relacionando",
      "B) Quem só organiza a festa",
      "C) Quem não gosta de música",
      "D) Quem paga a entrada"
    ],
    correta: "A",
    explicacao: "Voyeur é quem sente prazer observando (de forma consensual e permitida no ambiente)."
  },
  {
    pergunta: "Antes da primeira experiência liberal do casal, o que NÃO pode faltar?",
    opcoes: [
      "A) Ir escondido sem avisar o(a) parceiro(a)",
      "B) Conversa franca sobre limites, regras e palavra de segurança",
      "C) Beber até perder a noção",
      "D) Prometer que nunca mais vão conversar sobre isso"
    ],
    correta: "B",
    explicacao: "Alinhamento prévio e palavra de segurança evitam mágoas e garantem que seja prazeroso pros dois."
  },
  {
    pergunta: "Polêmica/Tabu: Homem que fica com outro homem em um ménage ou swing deixa de ser hétero?",
    opcoes: [
      "A) Sim, perde o direito de entrar em festas",
      "B) Sexualidade é pessoal; no meio liberal o que importa é o respeito e o combinado do casal, não rótulos",
      "C) É proibido por regra nas casas de swing",
      "D) Só vale se ninguém souber"
    ],
    correta: "B",
    explicacao: "No meio liberal maduro, cada um vive sua sexualidade (bi, hétero, curioso) sem julgamento ou preconceito."
  },
  {
    pergunta: "Polêmica/Tabu: Sentir ciúme depois de uma experiência liberal significa que o casal não serve para o meio?",
    opcoes: [
      "A) Sim, tem que terminar o relacionamento",
      "B) Não — ciúme é humano; o que define é como o casal conversa e ajusta os limites depois",
      "C) Significa que um dos dois traiu",
      "D) Nunca ninguém sente ciúme no meio"
    ],
    correta: "B",
    explicacao: "Até casais experientes sentem insegurança às vezes. Diálogo pós-rolê ('aftercare') resolve muito mais que proibir."
  },
  {
    pergunta: "Polêmica/Tabu: Em um casal liberal, é justo um dos dois ter mais liberdade que o outro (ex: só a mulher pode ficar com outros)?",
    opcoes: [
      "A) Só é justo se ambos concordarem livremente com esse acordo",
      "B) Nunca pode existir acordo assim",
      "C) O homem sempre manda nas regras",
      "D) Tem que ser escondido para funcionar"
    ],
    correta: "A",
    explicacao: "Não existe modelo único: se o acordo é consensual e os dois estão felizes (ex: hotwife/cuckold), funciona perfeitamente."
  },
  {
    pergunta: "Polêmica/Tabu: Qual é o maior tabu que costuma travar iniciantes na primeira ida a uma casa de swing?",
    opcoes: [
      "A) Achar que todo mundo é obrigado a transar logo na entrada",
      "B) O preço da bebida",
      "C) O estilo de música",
      "D) Ter que usar roupa social"
    ],
    correta: "A",
    explicacao: "Muita gente vai só para conhecer, beber e observar — ninguém é obrigado a fazer nada."
  },
  {
    pergunta: "Polêmica/Tabu: Comprar conteúdo +18 de criadores(as) do meio sendo comprometido(a) é traição?",
    opcoes: [
      "A) Sempre é traição grave",
      "B) Depende exclusivamente do combinado do casal — para muitos é consumo normal ou até feito junto",
      "C) É proibido por lei",
      "D) Só vale se for de graça"
    ],
    correta: "B",
    explicacao: "Traição é quebrar o acordo do casal. Quando há transparência, muitos casais consomem juntos."
  }
];

const quizzesLiberaisAtivos = new Map();

export default {
  name: "quizliberal",
  description: "Quiz +18 sobre etiqueta, regras e vivência no meio liberal",
  commands: ["quizliberal", "quiz-liberal", "quizzliberal"],
  usage: `${PREFIX}quizliberal [A, B, C ou D para responder]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, sendReply, sendReact, remoteJid, userLid, pushName }) => {
    const resposta = args[0]?.toUpperCase()?.trim();

    if (resposta && ["A", "B", "C", "D"].includes(resposta)) {
      const quizAtual = quizzesLiberaisAtivos.get(remoteJid);
      if (!quizAtual) {
        return sendReply(
          `⚠️ Não há nenhum quiz liberal ativo! Digite *${PREFIX}quizliberal* para gerar uma pergunta.`
        );
      }

      quizzesLiberaisAtivos.delete(remoteJid);

      if (resposta === quizAtual.correta) {
        const pts = addQuizPoint(remoteJid, userLid, pushName);
        await sendReact("🔥");
        return sendReply(
          `🔥 *MANDOU BEM, ${pushName || "Membro"}!* 😈👏\n\n` +
          `Alternativa correta: *(${quizAtual.correta})*\n` +
          `🏅 *Seus pontos na semana:* ${pts} (veja *${PREFIX}rankquiz*)\n` +
          `📌 *Regra do meio:* ${quizAtual.explicacao}\n\n` +
          `Próxima pergunta: *${PREFIX}quizliberal*`
        );
      }

      await sendReact("❌");
      return sendReply(
        `❌ *PASSOU LONGE!* 😅\n\n` +
        `Você marcou (${resposta}), mas a correta era *(${quizAtual.correta})*.\n` +
        `📌 *Regra do meio:* ${quizAtual.explicacao}\n\n` +
        `Tentar outra: *${PREFIX}quizliberal*`
      );
    }

    const questao = drawFromDeck(remoteJid, "quizliberal", QUIZZES_LIBERAIS);
    quizzesLiberaisAtivos.set(remoteJid, questao);

    await sendReact("😈");

    return sendReply(
      `😈 *QUIZ DO MEIO LIBERAL (+18)* 🔥\n\n` +
      `❓ *Pergunta:*\n_${questao.pergunta}_\n\n` +
      `${questao.opcoes.join("\n")}\n\n` +
      `👉 Responda com:\n` +
      `*${PREFIX}quizliberal A*, *B*, *C* ou *D*`
    );
  }
};
