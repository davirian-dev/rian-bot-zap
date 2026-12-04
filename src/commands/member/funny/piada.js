import { PREFIX } from "../../../config.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";

const PIADAS = [
  "Qual é o café favorito dos desenvolvedores de IA? O Java-script!",
  "— Amor, você me acha gorda?\n— Não, claro que não!\n— Fala a verdade!\n— Juro por Deus! Você só ocupa bastante espaço no meu coração.",
  "Por que os químicos são excelentes em resolver problemas? Porque eles têm todas as soluções!",
  "— Doutor, como foi o meu parto?\n— Foi tudo bem, mas quando a criança nasceu, ela deu um tapa no bumbum do médico e disse: 'E aí, beleza?'",
  "O que o pato falou para a pata? Vem Quá!",
  "Por que o livro de matemática se suicidou? Porque tinha muitos problemas.",
  "Qual é o contrário de volátil? Vem cá, sobrinho!",
  "— Pai, o que é um eco?\n— É a única coisa que consegue ter a última palavra com a sua mãe.",
  "Como o Batman faz para entrar na Bat-caverna? Ele bate palma e diz: 'Abre-te Bat-sésamo!'",
  "O que a Lua disse para o Sol? 'Você é tão grande e ainda não te deixam sair à noite!'",
  "Por que o jacaré tirou o filho da escola? Porque ele réptil de ano!",
  "Qual é o cúmulo da paciência? Comer sopa de letrinhas em ordem alfabética.",
  "Por que a plantinha não foi atendida no hospital? Porque só tinha médico de plantão!",
  "O que o zero disse para o oito? 'Belo cinto!'",
  "Por que o computador foi ao médico? Porque estava com vírus e sem memória!",
  "Qual é o queijo que mais sofre? O queijo ralado!",
  "O que um tijolo falou para o outro? 'Há um ciúme entre nós!'",
  "— Garçom, tem uma mosca na minha sopa!\n— Fala baixo, senão todo mundo vai querer também!",
  "Por que o fantasma entrou no elevador? Para elevar o espírito!",
  "Qual é o animal que não vale mais nada? O javali!",
  "O que o tomate foi fazer no banco? Tirar extrato!",
  "Por que o lápis se deu mal na prova? Porque ele estava sem ponta!",
  "— Amor, acabei de fazer um teste de paciência e passei!\n— E o resultado?\n— Ainda tô esperando você ficar pronta pra sair!",
  "Qual é a cidade brasileira que não tem táxi? Uberlândia!",
  "O que a impressora disse para a outra impressora? 'Essa folha é sua ou é impressão minha?'",
  "Por que o bombeiro não gosta de andar? Porque ele socorre!",
  "O que o pagodeiro foi fazer na igreja? Cantar pá God!",
  "Qual é o cúmulo da força? Dobrar a esquina!",
  "Por que a vaca foi pro espaço? Para se encontrar com o vácuo!",
  "O que o chão falou pra mesa? 'Fecha as pernas que eu tô vendo tudo!'",
  "Por que o relógio foi expulso da escola? Porque vivia matando o tempo!",
  "— Doutor, toda vez que tomo café sinto uma dor no olho direito!\n— Já tentou tirar a colherzinha da xícara?"
];

const CABECALHOS_PIADA = [
  "🎭 *MOMENTO DO HUMOR* 😂",
  "🎤 *STAND-UP DO GRUPO* 🤣",
  "😂 *PIADA DA RODADA* 🎭"
];

export default {
  name: "piada",
  description: "Conta uma piada engraçada para animar o chat ou o grupo",
  commands: ["piada", "joke", "humor", "rir"],
  usage: `${PREFIX}piada`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply, sendReact }) => {
    await sendReact("😂");
    const piada = drawFromDeck(remoteJid, "piada", PIADAS);
    return sendReply(`${pickVariant(CABECALHOS_PIADA)}\n\n${piada}`);
  }
};
