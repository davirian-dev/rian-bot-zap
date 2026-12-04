import { PREFIX } from "../../../config.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";

const EU_NUNCA = [
  "Eu nunca fiquei com mais de uma pessoa na mesma noite.",
  "Eu nunca mandei mensagem bêbado(a) pro(a) ex me arrependendo na manhã seguinte.",
  "Eu nunca tive um crush secreto em alguém deste grupo.",
  "Eu nunca fingi que estava dormindo ou ocupado(a) para evitar um encontro.",
  "Eu nunca mandei uma foto picante e fiquei com medo de vazar.",
  "Eu nunca beijei alguém sem saber o nome da pessoa.",
  "Eu nunca fui a uma casa de swing ou festa liberal.",
  "Eu nunca inventei uma desculpa esfarrapada para ir embora de um encontro ruim.",
  "Eu nunca tive uma fantasia liberal que ainda não contei pra ninguém.",
  "Eu nunca participei de um ménage ou flerte a três.",
  "Eu nunca dancei sozinho(a) sem roupa na frente do espelho.",
  "Eu nunca curti uma foto antiga de alguém por engano enquanto stalkeava.",
  "Eu nunca fiquei com alguém em um lugar público com risco de ser pego(a).",
  "Eu nunca assinei (ou tive curiosidade de assinar) um conteúdo +18.",
  "Eu nunca troquei mensagens picantes no meio do expediente de trabalho.",
  "Eu nunca fiquei com alguém só pela química física sabendo que não daria namoro.",
  "Eu nunca dei match com alguém conhecido e fingi que não vi.",
  "Eu nunca usei venda, algema ou algum acessório diferente na hora H.",
  "Eu nunca fiz chamada de vídeo quente na madrugada.",
  "Eu nunca senti ciúme e tesão ao mesmo tempo imaginando meu(minha) parceiro(a) com outra pessoa.",
  "Eu nunca fui pra um motel de última hora sem planejar nada.",
  "Eu nunca menti dizendo 'estou chegando' quando ainda estava saindo do banho.",
  "Eu nunca beijei alguém do mesmo sexo numa festa ou resenha.",
  "Eu nunca gravei um vídeo íntimo só pra guardar de lembrança.",
  "Eu nunca tive vontade de passar um fim de semana inteiro numa pousada liberal.",
  "Eu nunca dei o primeiro passo mandando mensagem no privado de alguém do grupo.",
  "Eu nunca fiquei excitado(a) só com a voz de alguém num áudio.",
  "Eu nunca mandei um nude sem querer pro chat errado (ou quase mandei).",
  "Eu nunca fiz amizade com alguém só porque achei a pessoa muito atraente.",
  "Eu nunca sonhei com alguém que não devia e acordei rindo.",
  "Eu nunca saí de um encontro direto para o motel sem nem passar em casa.",
  "Eu nunca usei aplicativo de relacionamento estando comprometido(a) (com ou sem combinado).",
  "Eu nunca fiquei com alguém bem mais velho(a) ou bem mais novo(a) que eu.",
  "Eu nunca mandei foto de visualização única só pra provocar e deixei a pessoa na vontade.",
  "Eu nunca fiz sexo no carro estacionado em algum lugar escondido.",
  "Eu nunca fui em uma praia de naturismo ou tive vontade de ir.",
  "Eu nunca troquei olhares com um casal e entendi na hora que o clima era mútuo.",
  "Eu nunca dei um beijo triplo.",
  "Eu nunca fiquei sem dormir a noite inteira por causa de uma conversa quente no WhatsApp.",
  "Eu nunca usei lingerie ou cueca nova só pensando em quem ia tirar depois.",
  "Eu nunca fiz um strip-tease (ou tentei fazer) pra alguém.",
  "Eu nunca fiquei com alguém que conheci no mesmo dia.",
  "Eu nunca recebi uma proposta indecente e fiquei balançado(a) antes de responder.",
  "Eu nunca entrei num sex shop e saí com sacola cheia.",
  "Eu nunca fingi que não sabia de nada quando alguém deu em cima na cara dura.",
  "Eu nunca tive um(a) amigo(a) colorido(a) que durou anos.",
  "Eu nunca fui flagrado(a) ou quase flagrado(a) na hora H.",
  "Eu nunca mandei áudio gemendo ou falando besteira só pra testar a reação.",
  "Eu nunca aceitei um convite de última hora só porque a pessoa era muito gostosa.",
  "Eu nunca fiz massagem tântrica ou recebi uma que terminou em algo a mais.",
  "Eu nunca me apaixonei por alguém que era pra ser só uma noite.",
  "Eu nunca saí sem calcinha ou sem cueca de propósito.",
  "Eu nunca fiquei com duas pessoas do mesmo círculo de amigos.",
  "Eu nunca respondi um story só com foguinho 🔥 esperando render assunto.",
  "Eu nunca combinei um 'só um drink' sabendo perfeitamente onde ia terminar.",
  "Eu nunca me arrependi de NÃO ter ido atrás de alguém que deu mole.",
  "Eu nunca usei um brinquedinho erótico acompanhado(a).",
  "Eu nunca participei de uma brincadeira de verdade ou desafio que passou dos limites.",
  "Eu nunca fiquei com alguém só pelo cheiro ou pela pegada.",
  "Eu nunca entrei no PV de alguém depois de ver uma resposta aqui no grupo.",
  "Eu nunca gozei no meio de um sexo oral sem conseguir segurar.",
  "Eu nunca fiz sexo anal e adorei (ou tenho muita vontade de experimentar).",
  "Eu nunca transei sem parar por mais de 2 horas seguidas.",
  "Eu nunca fui chupado(a) ou chupei alguém dentro de um carro em movimento ou estacionado.",
  "Eu nunca participei de um sexo a três onde todo mundo se pegou sem frescura.",
  "Eu nunca pedi pra levar tapa na bunda ou puxão de cabelo na hora H.",
  "Eu nunca gozei duas vezes seguidas sem nem dar pausa.",
  "Eu nunca assisti meu(minha) parceiro(a) transando com outra pessoa bem na minha frente.",
  "Eu nunca transei em um lugar onde outras pessoas podiam ouvir os gemidos.",
  "Eu nunca mandei um vídeo meu se masturbando para alguém especial."
];

const CABECALHOS = [
  "🍻 *EU NUNCA... (EDIÇÃO CLUB CASALZAUM)* 🍻",
  "🥃 *HORA DA VERDADE: EU NUNCA!* 🔥",
  "🥂 *DESCE A DOSE! EU NUNCA...* 😈",
  "🍻 *SEM MENTIR NO GRUPO: EU NUNCA...* 👀"
];

const CTAS = [
  "🍺 Quem *JÁ FEZ*, reage com 🍻 ou confessa aqui!\n😇 Quem *NUNCA FEZ*, reage com 😇!",
  "🔥 *JÁ FIZ* ➔ reage com 🔥\n😇 *SOU SANTO(A)* ➔ reage com 😇",
  "🥃 Se já fez, paga um gole e reage com 🥃!\n👀 Se ainda tem vontade, reage com 👀!"
];

export default {
  name: "eununca",
  description: "Envia uma pergunta clássica do jogo Eu Nunca para o grupo interagir",
  commands: ["eununca", "neverhaveiever", "nunca"],
  usage: `${PREFIX}eununca`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply, sendReact }) => {
    await sendReact("🍻");
    const frase = drawFromDeck(remoteJid, "eununca", EU_NUNCA);

    return sendReply(
      `${pickVariant(CABECALHOS)}\n\n` +
      `👉 _"${frase}"_\n\n` +
      `${pickVariant(CTAS)}`
    );
  }
};
