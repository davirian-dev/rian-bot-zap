import { PREFIX } from "../../../config.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";

const DESAFIOS_QUENTES = [
  "Mande um áudio de 5 segundos falando uma frase provocativa bem baixinho no grupo! 🔥",
  "Tire uma foto só da sua boca mordendo o lábio inferior e mande aqui!",
  "Revele o fetiche mais ousado que você tem e ainda não realizou.",
  "Diga o nome de quem você achou mais charmoso(a) ou atraente aqui no grupo.",
  "Mande uma foto mostrando apenas a nuca ou o ombro com olhar misterioso.",
  "Conte como foi a sua primeira experiência liberal ou quando despertou o interesse pelo meio.",
  "Grave um áudio dizendo o que você faria se estivesse a sós com alguém que te atrai muito.",
  "Mande a música mais sexy da sua playlist que não pode faltar na hora H.",
  "Escolha alguém do grupo e mande um elogio ousado sem usar emojis.",
  "Confesse qual é o lugar mais inusitado onde você já teve vontade de ficar com alguém.",
  "Mande 3 emojis que descrevam exatamente o seu humor hoje na cama.",
  "Diga qual parte do corpo de outra pessoa mais chama a sua atenção de cara.",
  "Conte qual foi a cantada mais sem vergonha que já funcionou com você.",
  "Mande uma foto do seu look atual (ou só de um detalhe dele) pra galera avaliar de 0 a 10.",
  "Revele se você prefere tomar a iniciativa ou ser conduzido(a) quando o clima esquenta.",
  "Cite uma fantasia que você toparia viver em uma festa liberal em Salvador.",
  "Mande um áudio sussurrando 'hoje o Club Casalzaum vai pegar fogo'.",
  "Confesse se já ficou com alguém só pela voz ou pelo jeito de mandar mensagem.",
  "Diga qual bebida te deixa mais solto(a) e no clima para uma noite inesquecível.",
  "Escolha um casal ou membro do grupo para pagar um drink simbólico no próximo encontro.",
  "Revele qual é o maior 'broxante' imediato pra você num encontro.",
  "Conte em 1 frase como seria o seu date perfeito sem censura (mas sem quebrar as regras do Zap!).",
  "Diga se você já teve um crush secreto em alguém do meio liberal.",
  "Mande a frase mais picante que você usaria para chamar alguém pro privado.",
  "Revele: luz acesa, meia-luz ou no escuro total — e justifique!",
  "Confesse qual elogio te desmonta na hora quando sussurrado no ouvido.",
  "Desafie outro membro do grupo marcando @ele(a) para responder a próxima rodada.",
  "Conte qual foi a maior loucura que você já fez por desejo.",
  "Diga se você prefere motel temático, hotel 5 estrelas ou uma praia deserta à noite.",
  "Mande um print ou diga a última música romântica/sensual que você ouviu."
];

const TITULOS_ALVO = [
  "🌶️ *DESAFIO LIBERAL LANÇADO!* 🔥",
  "😈 *VALENDO! MISSÃO HOT NA ÁREA* 🔥",
  "🚨 *ATENÇÃO: DESAFIO CASALZAUM ATIVADO!* 🌶️",
  "🔥 *QUEM É DE VERDADE NÃO ARREGA!* 😈"
];

const FECHAMENTOS_ALVO = [
  "_E aí, vai encarar ou vai arregar?_ 😏🥂",
  "_O grupo inteiro tá olhando... cumpre ou paga prenda?_ 👀🔥",
  "_Sem desculpa! Manda ver aqui no chat._ 😈✨",
  "_Mostra que tem coragem e cumpre agora!_ 🌶️"
];

const FECHAMENTOS_LIVRE = [
  "_Quem tiver coragem de cumprir primeiro manda aqui no grupo!_",
  "_Quem vai puxar a fila e cumprir essa primeiro?_ 👀🔥",
  "_Valendo ponto de respeito no Club Casalzaum pra quem cumprir agora!_ 🥂"
];

export default {
  name: "desafiohot",
  description: "Desafio liberal e interativo para apimentar a conversa no grupo",
  commands: ["desafiohot", "hotdesafio", "provocacao"],
  usage: `${PREFIX}desafiohot [@membro opcional]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply, sendReact, isReply, replyJid, mentions, pushName }) => {
    await sendReact("🔥");

    const desafio = drawFromDeck(remoteJid, "desafiohot", DESAFIOS_QUENTES);

    let alvo = "";
    if (mentions && mentions.length > 0) {
      alvo = `@${mentions[0].split("@")[0]}`;
    } else if (isReply && replyJid) {
      alvo = `@${replyJid.split("@")[0]}`;
    }

    if (alvo) {
      return sendReply(
        `${pickVariant(TITULOS_ALVO)}\n\n` +
        `👤 *Desafiador(a):* ${pushName || "Alguém ousado"}\n` +
        `🎯 *Para cumprir:* ${alvo}\n\n` +
        `😈 *Seu desafio:*\n_"${desafio}"_\n\n` +
        `${pickVariant(FECHAMENTOS_ALVO)}`
      );
    }

    return sendReply(
      `${pickVariant(TITULOS_ALVO)}\n\n` +
      `😈 *Desafio da rodada:*\n_"${desafio}"_\n\n` +
      `${pickVariant(FECHAMENTOS_LIVRE)}\n` +
      `_Para desafiar alguém específico: ${PREFIX}desafiohot @usuario_`
    );
  }
};
