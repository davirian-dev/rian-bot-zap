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
  "Eu nunca sonhei com alguém que não devia e acordei rindo."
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
