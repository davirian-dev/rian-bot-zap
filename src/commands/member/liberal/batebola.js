import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const PARES_BATEBOLA = [
  "Dominar ou ser dominado(a)?",
  "Vender pack ou fazer chamada de vídeo?",
  "Casal ou single?",
  "Luz acesa ou meia-luz?",
  "Gravar POV ou câmera fixa no tripé?",
  "Ménage feminino ou ménage masculino?",
  "Soft swap (carícias) ou full swap (troca completa)?",
  "Ser observado(a) (exibicionismo) ou observar (voyeurismo)?",
  "Venda nos olhos ou algemas?",
  "Preliminares lentas ou pegada forte logo de cara?",
  "Motel com hidro ou suíte de hotel com varanda?",
  "Áudio erótico no ouvido ou foto em visualização única?",
  "Dirty talk pesado ou silêncio cheio de olhar?",
  "Festa privê ou encontro reservado a quatro paredes?",
  "Massagem com óleo quente ou brincadeira com gelo?",
  "Lingerie de renda ou couro/látex?",
  "Tapas consensuais ou mordidinhas no pescoço?",
  "Sexo de manhã acordando ou de madrugada sem hora pra dormir?",
  "Espelho de frente pra cama ou câmera gravando tudo?",
  "Collab planejada com roteiro ou química 100% improvisada?",
  "Criar conteúdo solo ou em casal/collab?",
  "Prévia misteriosa censurada ou teaser bem direto?",
  "Roleplay de fantasia ou clima caseiro sem filtro?",
  "Brinquedo com controle remoto ou só mãos e boca?",
  "Chuveiro quente com vapor ou banco de trás do carro?",
  "Vinho antes de começar ou gin tônica no esquenta?",
  "Tomar iniciativa ou ser provocado(a) até não aguentar?",
  "Receber mimo surpresa ou pedido personalizado?",
  "Fazer a pessoa implorar ou ir direto ao ponto?",
  "Beijo demorado no pescoço ou puxão firme no cabelo?",
  "Trocar de papéis (switch) ou manter sempre o mesmo papel?",
  "Encontro marcado com dias de antecedência ou convite de última hora?",
  "Conversa quente no privado antes ou descobrir tudo ao vivo?",
  "Casa liberal lotada ou suíte fechada só pros escolhidos?",
  "Música lenta de fundo ou sem música pra ouvir cada som?",
  "Gravar bastidores/making of ou só a cena principal?",
  "Fetiche por pés/mãos ou fetiche por uniformes?",
  "Dark room misterioso ou quarto bem iluminado?",
  "Pernoite completo ou rapidinha cheia de adrenalina?",
  "Divulgar collab no X/Instagram ou deixar exclusivo no VIP?"
];

export default {
  name: "batebola",
  description: "Bate-Bola de Fetiches (+18): 5 perguntas rápidas de 'X ou Y' para responder e passar a bola",
  commands: ["batebola", "batebolahot", "xy"],
  usage: `${PREFIX}batebola [@membro]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    remoteJid,
    userLid,
    mentions,
    isReply,
    replyJid,
    sendReply,
    sendReact,
  }) => {
    await sendReact("⚡");

    const perguntas = [];
    for (let i = 0; i < 5; i++) {
      perguntas.push(drawFromDeck(remoteJid, "batebola-fetiches", PARES_BATEBOLA));
    }

    const alvoId =
      mentions?.[0] || (isReply && replyJid ? replyJid : userLid || null);
    const mencoes = alvoId ? [alvoId] : [];
    const alvoTexto = alvoId ? `@${alvoId.split(":")[0].split("@")[0]}` : "Você";

    const lista = perguntas.map((p, idx) => `${idx + 1}. *${p}*`).join("\n");

    return sendReply(
      `⚡ *BATE-BOLA DE FETICHES — CLUB CASALZAUM* 🔥\n\n` +
      `🎯 *Na berlinda agora:* ${alvoTexto}\n\n` +
      `Responda rapidinho (sem pensar muito!):\n\n` +
      `${lista}\n\n` +
      `👉 _Terminou de responder? Passe a bola marcando o próximo com *${PREFIX}batebola @membro*!_ 😈`,
      mencoes
    );
  }
};
