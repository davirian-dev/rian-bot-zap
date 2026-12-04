import { PREFIX } from "../../../config.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";

const VERDADES = [
  "Qual foi o fetiche mais ousado que você já realizou ou tem vontade de realizar?",
  "Você prefere dominar ou ser dominado(a) entre quatro paredes?",
  "Qual o lugar mais inusitado ou arriscado onde você já transou?",
  "Já teve alguma experiência liberal (ménage, swing, troca) ou toparia experimentar?",
  "O que uma pessoa precisa fazer para te deixar com água na boca em 30 segundos?",
  "Qual peça íntima você mais gosta de usar (ou ver alguém usando)?",
  "Se pudesse escolher alguém aqui do grupo para um date secreto, quem seria?",
  "O que você acha mais atraente no meio liberal?",
  "Qual foi a mensagem ou foto mais quente que você já mandou no privado?",
  "Já ficou excitado(a) em público e teve que disfarçar?",
  "Qual foi a maior surpresa positiva que você já teve na cama com alguém?",
  "Você já ficou com alguém só pela pegada sabendo que não tinha futuro?",
  "Qual parte do corpo te faz perder o controle quando recebe um toque ou beijo?",
  "Já teve vontade de visitar uma casa de swing em Salvador? Com quem iria?",
  "Qual é o maior 'broxante' pra você na hora H?",
  "Você prefere uma noite intensa de conversas provocativas ou ir direto pra ação?",
  "Já fantasiou com algum casal famoso ou criador(a) +18?",
  "Qual foi o elogio mais quente que já sussurraram no seu ouvido?",
  "Você toparia gravar um vídeo caseiro no sigilo absoluto?",
  "Entre beijo no pescoço, mordidinha ou olhar fixo: o que te desmonta primeiro?",
  "Qual é a fantasia sexual mais pesada que você já imaginou mas nunca contou no chat?",
  "Você já gozou assistindo conteúdo de algum criador(a) do grupo ou do meio?",
  "Qual foi a maior sacanagem que você já topou fazer em uma gravação ou encontro?",
  "Você prefere preliminar longa no ouvido e boca ou pegada bruta direto ao ponto?",
  "Já ficou com vontade de chamar alguém específico deste grupo pro motel? Diga a inicial!",
  "Qual é o fetiche que você considera 'tabu' mas morre de tesão só de pensar?",
  "O que te dá mais tesão: mandar nudes/prévias, receber ou gravar junto?",
  "Qual posição sexual você considera nota 1000 e nunca falta na sua cama?"
];

const DESAFIOS = [
  "Mande um áudio de 5 segundos dando um suspiro ou falando uma frase provocativa.",
  "Mande uma foto do seu olhar mais sedutor agora.",
  "Faça um elogio bem picante para a última pessoa que mandou mensagem no grupo.",
  "Conte sem censura (mas dentro das regras do Zap) uma lembrança quente inesquecível.",
  "Mande 3 emojis que definam o que você queria estar fazendo exatamente agora.",
  "Descreva em 1 frase o look que você usaria numa festa liberal hoje à noite.",
  "Escolha alguém do grupo e mande uma cantada estilo Casalzaum no chat.",
  "Grave um áudio dizendo: 'Davi e Mari, me convidem para a laje do Casalzaum!'",
  "Diga qual o tipo de carícia ou toque que te desmonta por completo.",
  "Compartilhe uma música que você sempre escuta para entrar no clima.",
  "Mande um 'oi sumido(a) 👀' marcando alguém aleatório do grupo.",
  "Dê uma nota de 0 a 10 para a sua própria pegada e justifique em 1 linha.",
  "Revele sua bebida favorita para esquentar um encontro.",
  "Escolha dois membros do grupo que fariam um casalzaum de respeito.",
  "Mande um áudio sussurrando seu drink ou perfume favorito.",
  "Conte qual é a sua regra número 1 de sigilo e respeito no meio liberal.",
  "Proponha um tema polêmico para o grupo votar agora.",
  "Mande uma foto do seu copo, garrafa ou cantinho de onde você está agora.",
  "Confesse qual comando desse bot você mais gosta de usar na madrugada.",
  "Passe a vez desafiando outro membro marcando @ele(a) logo abaixo!",
  "Mande um áudio de até 10 segundos contando uma fantasia picante bem baixinho no microfone! 🎙️🔥",
  "Poste uma prévia censurada (ou foto de visualização única 1x dentro das regras) para o grupo avaliar! 📸😈",
  "Escolha alguém do grupo agora e faça um elogio bem ousado marcando a pessoa! 💬🔥",
  "Mande no chat a frase mais quente que você usaria na legenda de um post +18 hoje.",
  "Grave um áudio dando uma risada maliciosa e dizendo 'hoje eu não presto'. 😈",
  "Poste uma foto só de um detalhe provocante (mão, boca, nuca ou look) em visualização única 1x!",
  "Escolha um criador(a) ou casal do grupo e proponha uma ideia de collab maluca no chat! 🎬",
  "Confesse em 1 áudio de 5 segundos qual parte do corpo você mais gosta que chupem ou mordam."
];

const CABECALHOS = [
  "🔞 *VERDADE OU DESAFIO — CLUB CASALZAUM* 🔥",
  "😈 *VALENDO! VERDADE OU DESAFIO* 🌶️",
  "🔥 *SEM ARREGAR: VERDADE OU DESAFIO!* 🥂",
  "🎲 *A SORTE GIROU — VERDADE OU DESAFIO* 🔞"
];

const FECHAMENTOS = [
  "*Arregou ou vai encarar? Responda no chat!* 😈✨",
  "*O grupo tá esperando... manda ver agora!* 🔥👀",
  "*Sem enrolação! Cumpre ou confessa aí!* 🥂",
  "*Quem é do Club Casalzaum não foge da raia!* 🌶️"
];

export default {
  name: "verdadeoudesafio",
  description: "Jogo de Verdade ou Desafio picante para o Club Casalzaum",
  commands: ["verdadeoudesafio", "vod", "hot", "verdade", "desafio"],
  usage: `${PREFIX}verdadeoudesafio (ou /verdade ou /desafio)`,

  handle: async ({ args, commandName, remoteJid, sendReply, sendReact, userLid }) => {
    await sendReact("🔥");

    const userNum = userLid ? userLid.split("@")[0] : "membro";
    const sub = (args[0] || "").toLowerCase();
    const cmd = (commandName || "").toLowerCase();

    let tipo = "";
    let texto = "";

    if (cmd === "verdade" || sub.includes("verdade") || sub === "v") {
      tipo = "💬 *VERDADE PICANTE*";
      texto = drawFromDeck(remoteJid, "vod-verdade", VERDADES);
    } else if (cmd === "desafio" || sub.includes("desafio") || sub === "d") {
      tipo = "😈 *DESAFIO NO WHATSAPP*";
      texto = drawFromDeck(remoteJid, "vod-desafio", DESAFIOS);
    } else {
      const isVerdade = Math.random() > 0.5;
      tipo = isVerdade ? "💬 *VERDADE PICANTE*" : "😈 *DESAFIO NO WHATSAPP*";
      texto = isVerdade
        ? drawFromDeck(remoteJid, "vod-verdade", VERDADES)
        : drawFromDeck(remoteJid, "vod-desafio", DESAFIOS);
    }

    const msg =
      `${pickVariant(CABECALHOS)}\n\n` +
      `A bola da vez é sua, @${userNum}!\n\n` +
      `${tipo}:\n` +
      `👉 _"${texto}"_\n\n` +
      `${pickVariant(FECHAMENTOS)}`;

    await sendReply(msg, userLid ? [userLid] : []);
  }
};
