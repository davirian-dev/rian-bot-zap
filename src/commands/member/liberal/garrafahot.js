import { PREFIX } from "../../../config.js";
import { lerContatosGrupos } from "../../../services/groupMembersSaver.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";
import { errorLog } from "../../../utils/logger.js";

const ACOES = [
  "dar um beijo molhado no pescoço de",
  "dar um tapa estalado e carinhoso na bunda de",
  "morder de leve o lábio de",
  "sussurrar no ouvido uma sacanagem proibida para",
  "fazer uma massagem sensual nas costas e ombros de",
  "tirar uma peça de roupa na frente de",
  "dançar coladinho(a) e com muito fogo com",
  "tomar um gole de drink diretamente no corpo de",
  "amarrar as mãos e provocar com beijos pelo corpo de",
  "vendar os olhos e deixar sentir o perfume bem de perto de",
  "propor um beijo triplo e sem pressa com",
  "puxar pelo cabelo com pegada firme e dar um beijo de tirar o fôlego em",
  "fazer uma pergunta íntima sem filtro que precisa ser respondida por",
  "dar um selinho demorado e provocante em",
  "fazer uma trilha de beijos do ombro até a orelha de",
  "passar um cubo de gelo bem devagar pelo pescoço de",
  "encostar na parede e dar um beijo de cinema em",
  "sentar no colo e provocar por 30 segundos sem deixar tocar",
  "dar uma mordidinha de arrepiar na nuca de",
  "mandar um áudio bem baixinho e provocante no PV de",
  "escolher uma fantasia ou fetiche para realizar com",
  "dar um abraço por trás com mão boba em",
  "fazer carinho lento na coxa por baixo da mesa de",
  "trocar um olhar fixo de 20 segundos sem rir com",
  "beijar a clavícula bem devagar de",
  "confessar o que faria num quarto fechado com",
  "dar um chupão discreto (onde ninguém veja) em",
  "preparar um drink especial e dar na boca de",
  "guiar as mãos vendadas pelo próprio corpo junto com",
  "combinar uma rodada de verdade ou desafio particular com"
];

const CABECALHOS_GARRAFA = [
  "🍾 *A GARRAFA HOT DO MEIO LIBERAL GIROU...* 🔥🔞",
  "🌀 *GIRO DA GARRAFA +18 — CLUB CASALZAUM!* 😈",
  "🥂 *GARRAFA NA MESA! CLIMA SUBIU!* 🔥"
];

const FECHAMENTOS_GARRAFA = [
  "_Têm coragem de cumprir essa no próximo encontro ou no privado?_ 😏🥂",
  "_E aí, aceita o desafio ou vai arreglar na frente do grupo?_ 👀🔥",
  "_Quero ver quem segura esse clima agora!_ 😈🍾"
];

export default {
  name: "garrafahot",
  description: "Gira a Garrafa Hot (+18) do meio liberal entre os membros do grupo",
  commands: ["garrafahot", "girargarrafa", "garrafa", "spin"],
  usage: `${PREFIX}garrafahot`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    socket,
    remoteJid,
    userLid,
    isGroup,
    sendReply,
    sendReact,
    getGroupMetadata,
  }) => {
    if (!isGroup) {
      return sendReply("⚠️ A Garrafa Hot deve ser girada dentro de um grupo!");
    }

    await sendReact("🍾");

    let participantes = [];

    // Método 1: Busca metadados ao vivo via getGroupMetadata ou socket direto
    try {
      let meta = null;
      if (typeof getGroupMetadata === "function") {
        meta = await getGroupMetadata(remoteJid);
      }
      if (!meta && socket?.groupMetadata) {
        meta = await socket.groupMetadata(remoteJid);
      }
      if (meta?.participants?.length) {
        participantes = meta.participants.map((p) => p.id || p.jid || p);
      }
    } catch (errMeta) {
      errorLog(`[GarrafaHot] Aviso ao buscar groupMetadata: ${errMeta.message}`);
    }

    // Método 2: Fallback pelo banco de membros salvo (contatos-grupos.json)
    if (!participantes.length) {
      try {
        const contatosSalvos = lerContatosGrupos();
        participantes = contatosSalvos
          .filter((c) => c.grupoId === remoteJid && c.id)
          .map((c) => c.id);
      } catch (_) {}
    }

    const autorId = userLid || socket.user?.id || "";
    let alvoId = null;

    // Normaliza para comparação (remove sufixos de device tipo :1@s.whatsapp.net)
    const autorLimpo = autorId.split(":")[0].split("@")[0];

    const outros = participantes.filter((p) => {
      const pId = typeof p === "string" ? p : p?.id || "";
      const pLimpo = pId.split(":")[0].split("@")[0];
      return pLimpo && pLimpo !== autorLimpo;
    });

    if (outros.length > 0) {
      const sorteado = outros[Math.floor(Math.random() * outros.length)];
      alvoId = typeof sorteado === "string" ? sorteado : sorteado.id;
    }

    const acao = drawFromDeck(remoteJid, "garrafahot", ACOES);

    const mencoes = [];
    let textoAutor = "Você";
    let textoAlvo = "alguém misterioso do grupo";

    if (autorId) {
      mencoes.push(autorId);
      textoAutor = `@${autorId.split("@")[0]}`;
    }

    if (alvoId) {
      mencoes.push(alvoId);
      textoAlvo = `@${alvoId.split("@")[0]}`;
    }

    return sendReply(
      `${pickVariant(CABECALHOS_GARRAFA)}\n\n` +
      `🌀 _A garrafa girou rápido, foi desacelerando... e parou!_\n\n` +
      `👤 *Quem girou:* ${textoAutor}\n` +
      `🎯 *A ponta da garrafa apontou para:* ${textoAlvo}\n\n` +
      `😈 *Ação Obrigatória do Casalzaum:*\n` +
      `👉 *${textoAutor}* deve *${acao}* *${textoAlvo}*! 🔥\n\n` +
      `${pickVariant(FECHAMENTOS_GARRAFA)}`,
      mencoes
    );
  },
};
