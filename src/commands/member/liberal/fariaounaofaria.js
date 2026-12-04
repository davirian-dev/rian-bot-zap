import { PREFIX } from "../../../config.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";

const ITENS_HOT = [
  "ficar com um casal junto",
  "fazer um ménage com duas mulheres",
  "fazer um ménage com dois homens",
  "ir para uma casa de swing ou festa liberal presencial",
  "ser assistido(a) na hora H por outra pessoa",
  "assistir o(a) parceiro(a) com outra pessoa sentindo tesão",
  "transar em um lugar semi-público com risco de ser pego",
  "gravar um vídeo íntimo sensual no sigilo",
  "usar vendas, algemas ou dominação leve (BDSM)",
  "beijar alguém do mesmo sexo na resenha",
  "mandar uma foto provocante na madrugada para atiçar",
  "fazer massagem tântrica com óleo quente pelo corpo todo",
  "fazer um strip-tease particular",
  "tomar banho de piscina ou hidro sem roupa entre casais liberais",
  "fazer troca de carícias com outro casal na mesma suíte",
  "ir a uma festa à fantasia ou de máscaras sem saber quem é quem",
  "passar um fim de semana inteiro numa pousada liberal no Nordeste",
  "usar brinquedinhos eróticos controlados à distância num jantar",
  "fazer um roleplay fingindo que são dois desconhecidos num bar",
  "trocar de quarto com outro casal combinado antes",
  "participar de um jogo de Strip Poker ou Verdade ou Desafio presencial",
  "fazer uma sessão de fotos sensuais de casal",
  "sair para um date às cegas indicado por amigos do meio",
  "fazer amor de frente para um espelho gigante com luz baixa",
  "realizar uma fantasia em um motel temático de luxo",
  "experimentar shibari / amarração leve com cordas",
  "deixar o(a) parceiro(a) escolher 100% da sua roupa e do roteiro da noite",
  "fazer uma viagem surpresa só para curtir a dois sem celular",
  "participar de uma roda de bate-papo picante ao vivo numa casa de swing",
  "criar um perfil secreto de casal para conhecer novas pessoas"
];

const CABECALHOS = [
  "😈 *FARIA OU NÃO FARIA?* 🔞🔥",
  "🔥 *TERMÔMETRO LIBERAL: TOPA OU PASSA?* 😈",
  "🌶️ *TESTE DA MENTE ABERTA — CASALZAUM* 🔥",
  "👀 *SEJA SINCERO(A): VOCÊ FARIA?* 😈"
];

const FECHAMENTOS = [
  "_Votem e debatam com respeito no grupo!_ 🥂",
  "_Quero ver quem assume e quem vai se fazer de santo(a)!_ 👀🔥",
  "_Reage aí e conta se já rolou ou se tá na lista de desejos!_ 😈",
  "_Sem julgamento — aqui é Club Casalzaum!_ 🥂✨"
];

export default {
  name: "fariaounaofaria",
  description: "Dilema +18: Envia uma fantasia/situação liberal para o grupo votar",
  commands: ["fariaounaofaria", "faria", "toparia", "topaounaotopa"],
  usage: `${PREFIX}faria`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply, sendReact }) => {
    await sendReact("🔥");

    const item = drawFromDeck(remoteJid, "fariaounaofaria", ITENS_HOT);

    return sendReply(
      `${pickVariant(CABECALHOS)}\n\n` +
      `Você faria ou toparia:\n` +
      `👉 *"${item.toUpperCase()}"*?\n\n` +
      `────────────────────────\n` +
      `🔥 Reaja com 🔥 se você *FARIA COM CERTEZA / JÁ FEZ*!\n` +
      `👀 Reaja com 👀 se você *TOPARIA COM A PESSOA CERTA*!\n` +
      `🙈 Reaja com 🙈 se você *NÃO FARIA DE JEITO NENHUM*!\n\n` +
      `${pickVariant(FECHAMENTOS)}`
    );
  }
};
