import { PREFIX } from "../../../config.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";

const FETICHES = [
  "Dominar ou ser vendado(a) com toques lentos e gelo na pele.",
  "Sex tape caseiro no sigilo para guardar de recordação a dois.",
  "Massagem tântrica com óleos essenciais e beijos pelo corpo todo.",
  "Roleplay (interpretar papéis de desconhecidos em um bar ou hotel).",
  "Dirty talk sussurrado no ouvido com instruções bem claras.",
  "Lingerie ousada, cinta-liga ou salto alto na hora H.",
  "Espelhos grandes ao redor da cama para assistir a tudo de camarote.",
  "Troca de fotos provocantes durante o dia inteiro para atiçar a noite.",
  "Carícias em lugares discretos ou semi-públicos com adrenalina.",
  "Sexo matinal bem demorado e sem pressa para acordar com energia.",
  "Noite temática em casa de swing ou festa de máscaras.",
  "Banho de hidromassagem à luz de velas com vinho ou espumante.",
  "Brinquedinho erótico com controle remoto durante um jantar fora.",
  "Dominação leve com vendas, penas ou amarração suave.",
  "Ménage planejado com sintonia total e regras claras.",
  "Voyeurismo consentido — assistir ou ser observado(a) numa festa liberal.",
  "Jogos de cartas ou dados eróticos valendo prendas cada vez mais ousadas.",
  "Encontro em hotel de luxo com vista para o mar sem sair do quarto.",
  "Provocação lenta: proibido finalizar nos primeiros 30 minutos.",
  "Troca de mensagens quentes no privado fingindo que ainda estão se conhecendo.",
  "Hotwife / Cuckold consentido com muito diálogo e cumplicidade.",
  "Strip-tease particular ao som da sua música favorita.",
  "Fetiche por perfumes marcantes e mordidinhas lentas no pescoço.",
  "Suíte temática com pole dance ou cadeira erótica.",
  "Fim de semana inteiro num resort ou pousada liberal."
];

const CABECALHOS = [
  "🎭 *ROLETA DOS FETICHES — CASALZAUM* 🔞",
  "🔥 *FANTASIA SORTEADA DA RODADA* 🎭",
  "😈 *DESEJO LIBERAL NA MESA!* 🌶️",
  "✨ *RADAR DE FANTASIAS — CLUB CASALZAUM* 🔥"
];

const FECHAMENTOS = [
  "*Diz aí no grupo:* Você topa, já fez ou passa a vez? 😈",
  "*E aí:* tá na sua lista de desejos ou já riscou dela? 🔥👀",
  "*Manda a real no chat:* combina com você ou não? 🥂",
  "*Reage com 🔥 se topa ou 🙈 se passa!* 😈"
];

export default {
  name: "fetiche",
  description: "Sorteia uma fantasia ou fetiche picante para esquentar o chat",
  commands: ["fetiche", "fantasia", "desejo"],
  usage: `${PREFIX}fetiche`,

  handle: async ({ remoteJid, sendReply, sendReact, userLid }) => {
    await sendReact("🎭");

    const userNum = userLid ? userLid.split("@")[0] : "membro";
    const fetiche = drawFromDeck(remoteJid, "fetiche", FETICHES);

    const msg =
      `${pickVariant(CABECALHOS)}\n\n` +
      `E aí @${userNum}, essa fantasia combina com você?\n\n` +
      `💭 *A fantasia sorteada é:*\n` +
      `👉 _"${fetiche}"_\n\n` +
      `${pickVariant(FECHAMENTOS)}`;

    await sendReply(msg, userLid ? [userLid] : []);
  }
};
