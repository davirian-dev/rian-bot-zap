import { PREFIX } from "../../../config.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";

const PRENDAS = [
  "Mandar um elogio sincero e provocativo para um administrador do grupo.",
  "Mandar um áudio de 3 segundos falando uma frase sedutora no microfone.",
  "Contar qual a sua posição favorita na cama e por quê.",
  "Fazer um Pix de R$ 10 para o Casalzaum com /pix10 e receber um vídeo na hora!",
  "Mandar uma foto do seu copo, cerveja ou drink favorito agora.",
  "Fazer uma pergunta íntima para qualquer membro do grupo responder.",
  "Você teve sorte! Ganhou o direito de desafiar qualquer pessoa do grupo.",
  "Confessar qual é o seu maior ponto fraco quando o clima esquenta.",
  "Mandar uma cantada criativa pra última pessoa que falou no chat.",
  "Escolher 1 fetiche que você ainda quer riscar da sua lista este ano.",
  "Mandar 3 emojis que resumam sua vida amorosa atual.",
  "Dizer qual cidade ou lugar você sonha em curtir uma festa liberal.",
  "Dar nota de 0 a 10 para a animação do grupo hoje.",
  "Escolher alguém para pagar um drink simbólico no próximo encontro em Salvador.",
  "Contar em 1 frase o que te faz perder o interesse na hora.",
  "Mandar a música que não pode faltar na sua playlist de esquenta.",
  "Confessar se você é mais de provocar no chat ou surpreender pessoalmente.",
  "Escapar da prenda! Mas só se você puxar um /eununca ou /faria agora.",
  "Revelar qual foi a melhor noite liberal ou encontro que já teve.",
  "Marcar alguém do grupo para girar a roleta logo depois de você!"
];

const CABECALHOS = [
  "🎰 *ROLETA DO CASALZAUM GIROU!* 🔞",
  "🎡 *PAROU EM VOCÊ! ROLETA HOT* 🔥",
  "🚨 *GIRO DA SORTE (OU DO CAOS)!* 😈",
  "🎰 *ROLETA LIBERAL ATIVADA!* 🥂"
];

const FECHAMENTOS = [
  "*Tem 2 minutos para cumprir aqui no grupo ou vai pagar prenda em dobro!* 😈🔥",
  "*Caiu na roleta, tem que cumprir! O grupo tá de olho.* 👀🥂",
  "*Sem chororô! Manda ver agora no chat!* 🔥",
  "*Quero ver coragem pra cumprir essa na hora!* 😈✨"
];

export default {
  name: "roleta",
  description: "Gira a roleta do Casalzaum com prendas e dinâmicas",
  commands: ["roleta", "girar", "sorteiohot"],
  usage: `${PREFIX}roleta`,

  handle: async ({ remoteJid, sendReply, sendReact, userLid }) => {
    await sendReact("🎰");

    const userNum = userLid ? userLid.split("@")[0] : "membro";
    const prenda = drawFromDeck(remoteJid, "roleta", PRENDAS);

    const msg =
      `${pickVariant(CABECALHOS)}\n\n` +
      `A roleta parou em você, @${userNum}!\n\n` +
      `🎯 *Sua prenda/missão é:*\n` +
      `👉 _"${prenda}"_\n\n` +
      `${pickVariant(FECHAMENTOS)}`;

    await sendReply(msg, userLid ? [userLid] : []);
  }
};
