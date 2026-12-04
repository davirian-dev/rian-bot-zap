import { PREFIX } from "../../../config.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";

const DILEMAS = [
  "Nunca mais poder beijar na boca OU nunca mais poder fazer sexo?",
  "Saber exatamente o que o(a) parceiro(a) pensa na cama OU ter o poder de atrair quem você quiser?",
  "Viver uma aventura a três numa praia deserta OU um fim de semana num hotel 5 estrelas com tudo liberado?",
  "Nunca mais transar com a luz acesa OU nunca mais poder falar nada durante a hora H?",
  "Descobrir todos os segredos do seu crush OU deixar o grupo ler suas últimas 5 mensagens apagadas?",
  "Confessar seu fetiche mais secreto no grupo OU pagar uma rodada de drinks no próximo encontro?",
  "Passar 1 ano sem celular OU 1 ano sem nenhum tipo de prazer íntimo?",
  "Participar de uma troca de casais só assistindo OU participando de olhos vendados o tempo todo?",
  "Ter atração física absurda sem química de conversa OU conexão mental perfeita mas sem pegada?",
  "Ir a uma casa de swing em Salvador de surpresa OU organizar uma festa liberal privada com 4 casais?",
  "Sempre dominar na cama OU sempre ser dominado(a) com tudo no controle da outra pessoa?",
  "Ficar com um(a) criador(a) +18 famoso(a) uma única vez OU ter um(a) ficante fixo(a) nota 10 no sigilo?",
  "Receber um áudio bem quente no meio do trabalho OU uma foto surpresa no meio de um almoço em família?",
  "Fazer amor 1 hora com muita preliminar OU 3 rounds rápidos e intensos na mesma noite?",
  "Ter um relacionamento aberto com regras claras OU monogamia fechada com liberdade total de fetiches a dois?",
  "Viajar pra um resort liberal no Nordeste OU fechar uma suíte presidencial com hidromassagem?",
  "Esquecer a melhor noite da sua vida OU nunca mais poder repeti-la?",
  "Namorar alguém super ciumento(a) mas incrível na cama OU alguém super liberal mas sem ciúme nenhum?",
  "Gravar um vídeo íntimo e guardar no cofre OU nunca gravar nada mas poder realizar qualquer fantasia ao vivo?",
  "Flerte intenso a noite toda sem finalizar OU ir direto ao ponto em 10 minutos sem conversa?",
  "Beijo de tirar o fôlego na balada OU massagem tântrica lenta à luz de velas?",
  "Sair com um casal super experiente no meio OU ser o primeiro casal na experiência de alguém?",
  "Perder a timidez 100% por uma noite OU poder ler a mente de quem te olha na festa?",
  "Ficar preso(a) no elevador com seu crush secreto OU dividir um quarto de hotel só com 1 cama com ele(a)?",
  "Ter uma noite inesquecível com um desconhecido(a) em viagem OU realizar sua maior fantasia com alguém próximo?",
  "Transar no chuveiro quente OU na beira da piscina de madrugada?",
  "Ficar com alguém que geme alto demais OU com alguém que fica 100% em silêncio?",
  "Receber sexo oral por 30 minutos OU fazer em quem você deseja por 30 minutos?",
  "Ter uma noite de puro romantismo com velas e vinho OU uma noite selvagem sem regras?",
  "Ficar com um(a) ex que sabe exatamente o que você gosta OU experimentar alguém totalmente novo?",
  "Usar brinquedos eróticos na hora H OU só usar as mãos, boca e criatividade?",
  "Ter um encontro secreto numa cobertura com vista pro mar OU numa cabana isolada na serra?",
  "Ser surpreendido(a) com um beijo roubado no meio da festa OU com um convite direto no ouvido?",
  "Passar a noite inteira só nas preliminares sem penetração OU ir direto ao ponto sem preliminares?",
  "Ficar com alguém que tem o mesmo signo e vibe que você OU alguém totalmente oposto?",
  "Descobrir que alguém do grupo tem tesão em você OU descobrir quem já falou bem de você no PV?",
  "Fazer uma viagem de casal só vocês dois OU viajar em grupo com outros casais liberais?",
  "Tomar um drink afrodisíaco antes do encontro OU fazer uma massagem relaxante com óleo quente?",
  "Ter o poder de parar o tempo por 10 minutos no encontro OU de ler exatamente o que a pessoa quer?",
  "Ficar com alguém pela voz sedutora mesmo sem ver foto OU só pela foto sem nunca ouvir a voz?",
  "Realizar uma fantasia no escurinho de um cinema OU numa varanda de hotel?",
  "Ser chamado(a) pelo nome no ouvido bem baixinho OU receber um tapa leve na hora certa?",
  "Ter um sábado inteiro na cama sem sair do quarto OU uma noite inteira em uma festa privê?",
  "Ficar com alguém que beija muito bem mas é tímido(a) OU alguém super ousado(a) mas apressado(a)?",
  "Receber uma massagem tântrica completa OU um strip-tease exclusivo só pra você?",
  "Dormir de conchinha depois de uma noite intensa OU partir pro segundo round logo cedo?",
  "Ter um código secreto com seu(sua) parceiro(a) pra sair da festa direto pro motel OU improvisar na hora?",
  "Confessar qual é a sua posição favorita no grupo OU mostrar a última música da sua playlist hot?"
];

const CABECALHOS = [
  "⚖️ *O QUE VOCÊ PREFERE?* 🤔🔥",
  "🔥 *ESCOLHA DIFÍCIL — CLUB CASALZAUM* ⚖️",
  "😈 *DUAS OPÇÕES, ZERO MEIO-TERMO!* 🤔",
  "⚖️ *DILEMA PICANTE DA RODADA* 🥂"
];

const FECHAMENTOS = [
  "_Justifiquem a escolha no chat se tiverem coragem!_ 😈🥂",
  "_Quero ver quem vai ficar em cima do muro nessa!_ 👀🔥",
  "_Vota aí e defende seu lado no grupo!_ 💬✨",
  "_Essa divide o grupo fácil... qual você escolhe?_ 😏"
];

export default {
  name: "voceprefere",
  description: "Dilemas e escolhas difíceis (+18 e divertidas) para o grupo debater e votar",
  commands: ["voceprefere", "prefere", "oquevoceprefere", "dilema"],
  usage: `${PREFIX}voceprefere`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply, sendReact }) => {
    await sendReact("🤔");

    const dilema = drawFromDeck(remoteJid, "voceprefere", DILEMAS);

    return sendReply(
      `${pickVariant(CABECALHOS)}\n\n` +
      `👉 *Você preferiria:* ${dilema}\n\n` +
      `─────────────────────────\n` +
      `🅰️ Reaja com 🅰️ ou 1️⃣ para a *PRIMEIRA OPÇÃO*!\n` +
      `🅱️ Reaja com 🅱️ ou 2️⃣ para a *SEGUNDA OPÇÃO*!\n\n` +
      `${pickVariant(FECHAMENTOS)}`
    );
  }
};
