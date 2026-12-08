import { PREFIX } from "../../../config.js";
import { registrarBonusEngajamento } from "../../../services/groupActivityTracker.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const CONFISSOES_PRONTAS = [
  "Confesso que já troquei olhares com alguém comprometido(a) e só não rolou porque faltou oportunidade.",
  "Confesso que tenho um fetiche que nunca tive coragem de contar nem pro(a) meu(minha) parceiro(a).",
  "Confesso que já entrei no perfil de alguém desse grupo mais de uma vez só pra admirar.",
  "Confesso que prefiro mil vezes um clima construído no ouvido do que ir direto ao ponto.",
  "Confesso que já fiquei excitado(a) com uma conversa aparentemente inocente no WhatsApp.",
  "Confesso que minha melhor noite foi justamente com quem eu menos esperava.",
  "Confesso que já topei uma loucura de última hora só porque a voz da pessoa me desmontou.",
  "Confesso que tenho curiosidade em viver uma experiência em casa de swing só observando primeiro.",
  "Confesso que já mandei mensagem provocante e fiquei olhando o 'digitando...' com o coração acelerado.",
  "Confesso que adoro quando alguém toma a iniciativa sem rodeios e com respeito.",
  "Confesso que já gozei pensando em alguém deste grupo.",
  "Confesso que tenho vontade de fazer um ménage com alguém daqui, mas ainda não chamei no PV.",
  "Confesso que já assisti pornô escondido(a) no banheiro do trabalho ou da casa de família.",
  "Confesso que adoro sexo oral demorado mais do que a própria penetração.",
  "Confesso que já fiquei com alguém só pela putaria mesmo sabendo que não prestava.",
  "Confesso que tenho tesão em ser dominado(a) com força na hora H.",
  "Confesso que já mandei foto íntima de visualização única esperando a pessoa pedir mais.",
  "Confesso que já transei no motel e saí direto pra um compromisso sério como se nada tivesse acontecido.",
  "Confesso que já tive vontade de experimentar troca de casais só pela adrenalina de ver acontecer.",
  "Confesso que um áudio gemendo no meu ouvido me desmonta mais rápido que qualquer foto.",
  "Confesso que já fiz sexo no carro em um lugar onde quase fomos flagrados.",
  "Confesso que já me masturbei logo depois de uma conversa quente aqui no WhatsApp.",
  "Confesso que adoro quando a pessoa fala sacanagem bem baixinho no ouvido na hora H.",
  "Confesso que já fiquei com duas pessoas diferentes no mesmo fim de semana.",
  "Confesso que tenho curiosidade em usar brinquedos eróticos a dois ou a três.",
  "Confesso que já saí sem roupa íntima só pra provocar quem estava comigo.",
  "Confesso que já tive vontade de ficar com um casal inteiro só pra ver até onde ia.",
  "Confesso que adoro quando a pegada é firme, com tapa e puxão de cabelo na medida certa.",
  "Confesso que já recebi proposta indecente no PV e quase aceitei na hora.",
  "Confesso que minha maior fantasia ainda está na lista de 'vou realizar esse ano'."
];

export default {
  name: "confissao",
  description:
    "Envia uma confissão/conto formatado no grupo (ou sorteia uma confissão se usado sem texto)",
  commands: ["confissao", "confessar", "conto"],
  usage: `${PREFIX}confissao [seu texto ou conto opcional]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    fullArgs,
    remoteJid,
    userLid,
    webMessage,
    socket,
    sendText,
    sendReply,
    sendReact,
  }) => {
    const texto = (fullArgs || "").trim();

    await sendReact("🤫");

    if (texto) {
      const ganhouBonus = registrarBonusEngajamento(
        userLid || remoteJid,
        5,
        webMessage?.pushName || "",
      );
      const payload =
        `🤫 *CONFISSÃO ANÔNIMA DO CLUB* 🔥\n\n` +
        `_"${texto}"_\n\n` +
        `👀 _O que vocês acham disso? Reajam ou comentem!_\n` +
        `💌 _Quer confessar no sigilo? Mande *${PREFIX}confissao seu texto* no meu PV!_`;

      // Se enviado no PV do bot, publica 100% anônimo no grupo Geral
      if (!remoteJid?.endsWith("@g.us") && socket) {
        const geralJid =
          process.env.CLUB_CASALZAUM_GROUP_JID ||
          (process.env.DAILY_DIGEST_JIDS || "")
            .split(",")
            .map((j) => j.trim())
            .find((j) => j.endsWith("@g.us")) ||
          "120363431011611307@g.us";

        await socket.sendMessage(geralJid, { text: payload });
        return sendReply(
          "✅ Sua confissão foi publicada *100% anonimamente* no grupo *🥂 Geral | Club Casalzaum*! 🤫🔥" +
            (ganhouBonus ? "\n🏆 _Você ganhou *+5 pts* no Ranking da semana!_" : "")
        );
      }

      return sendText(payload);
    }

    const sorteada = drawFromDeck(remoteJid, "confissao", CONFISSOES_PRONTAS);
    return sendText(
      `🤫 *CONFISSÃO DA RODADA* 🔥\n\n` +
      `_"${sorteada}"_\n\n` +
      `💬 _Quer mandar a sua no sigilo? Envie *${PREFIX}confissao seu texto* no meu PV!_`
    );
  },
};
