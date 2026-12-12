import { PREFIX } from "../../../config.js";
import { isOptedOutFromGames } from "../../../services/gameOptOut.js";
import { lerContatosGrupos } from "../../../services/groupMembersSaver.js";
import { loadCreatorProfiles } from "../../../services/creatorProfiles.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { errorLog } from "../../../utils/logger.js";

const SITUACOES_GERAIS = [
  "Quem tem mais chances de mandar áudio no grupo errado às 3h da manhã?",
  "Quem tem mais chances de perder o voo ou o ônibus por causa de atraso?",
  "Quem tem mais chances de sumir do grupo por 1 semana e voltar como se nada tivesse acontecido?",
  "Quem tem mais chances de ficar bêbado(a) primeiro no rolê?",
  "Quem tem mais chances de mandar mensagem pro(a) ex depois de duas taças de vinho?",
  "Quem tem mais chances de cair no golpe do 'tô chegando' ainda estando de toalha?",
  "Quem tem mais chances de virar meme no grupo essa semana?",
  "Quem tem mais chances de dormir no meio de um filme bom?",
  "Quem tem mais chances de gastar o salário inteiro num fim de semana?",
  "Quem tem mais chances de puxar uma fofoca bombástica no chat?",
  "Quem tem mais chances de esquecer o aniversário de alguém importante?",
  "Quem tem mais chances de rir na hora mais séria possível?",
  "Quem tem mais chances de responder a mensagem só em pensamento?",
  "Quem tem mais chances de puxar o after quando todo mundo já quer ir embora?",
  "Quem tem mais chances de se apaixonar por alguém em menos de 48 horas?",
  "Quem tem mais chances de inventar uma desculpa absurda pra cancelar um rolê?",
  "Quem tem mais chances de quebrar a dieta antes da terça-feira?",
  "Quem tem mais chances de ficar famoso(a) do nada na internet?",
  "Quem tem mais chances de mandar print pra própria pessoa do print?",
  "Quem tem mais chances de cantar Evidências chorando no karaokê?",
  "Quem tem mais chances de chegar no encontro super atrasado(a) mas impecável?",
  "Quem tem mais chances de falar demais quando toma um drink forte?",
  "Quem tem mais chances de dar conselho amoroso perfeito e não seguir nenhum?",
  "Quem tem mais chances de passar o domingo inteiro maratonando série?",
  "Quem tem mais chances de se perder usando o GPS?",
  "Quem tem mais chances de comprar algo inútil só porque estava na promoção?",
  "Quem tem mais chances de virar o(a) DJ oficial da festa?",
  "Quem tem mais chances de acordar milionário(a) e não contar pra ninguém?",
  "Quem tem mais chances de stalkear alguém e curtir uma foto de 2018 sem querer?",
  "Quem tem mais chances de puxar assunto com um desconhecido na fila do bar?",
  "Quem tem mais chances de ganhar no cassino e apostar tudo de volta?",
  "Quem tem mais chances de mandar um 'oi sumido(a)' ainda hoje?",
  "Quem tem mais chances de esquecer onde estacionou o carro?",
  "Quem tem mais chances de organizar o próximo encontro do grupo?",
  "Quem tem mais chances de zerar a bateria do celular bem na hora importante?"
];

const SITUACOES_HOT = [
  "Quem tem mais chances de mandar foto em visualização única no grupo errado?",
  "Quem tem mais chances de puxar um ménage no primeiro encontro?",
  "Quem tem mais chances de topar um rolê liberal de última hora às 2h da manhã?",
  "Quem tem mais chances de esquecer a roupa íntima no motel?",
  "Quem tem mais chances de ser pego(a) no flagra num lugar proibido?",
  "Quem tem mais chances de mandar um áudio gemendo sem querer no chat?",
  "Quem tem mais chances de dominar completamente a cena quando fecha a porta?",
  "Quem tem mais chances de ter o histórico mais pesado do grupo?",
  "Quem tem mais chances de combinar uma collab quente ainda este mês?",
  "Quem tem mais chances de topar um beijo triplo hoje mesmo?",
  "Quem tem mais chances de gastar uma fortuna em lingerie ou acessórios de sex shop?",
  "Quem tem mais chances de transformar um jantar tranquilo em 4 horas de motel?",
  "Quem tem mais chances de mandar a cantada mais ousada no privado de alguém daqui?",
  "Quem tem mais chances de sugerir uma troca de casais no meio da festa?",
  "Quem tem mais chances de gravar um vídeo caseiro em frente ao espelho?",
  "Quem tem mais chances de perder a linha depois de dois shots de tequila?",
  "Quem tem mais chances de topar ir vendado(a) pra um encontro surpresa?",
  "Quem tem mais chances de receber um mimo generoso só pelo charme?",
  "Quem tem mais chances de deixar alguém do grupo sem dormir hoje?",
  "Quem tem mais chances de ter um fetiche super secreto que ninguém imagina?",
  "Quem tem mais chances de dar match com alguém do próprio grupo no off?",
  "Quem tem mais chances de estender o pernoite no motel porque o clima não esfriou?",
  "Quem tem mais chances de mandar um 'vem cá agora' de madrugada?",
  "Quem tem mais chances de ser a pessoa mais perigosa numa festa privê?",
  "Quem tem mais chances de usar brinquedo com controle remoto em público?",
  "Quem tem mais chances de ter a melhor química do Club Casalzaum?",
  "Quem tem mais chances de fazer cara de anjo no grupo e ser o(a) mais safado(a) no off?",
  "Quem tem mais chances de propor um jogo de verdade ou desafio sem limites?",
  "Quem tem mais chances de esquentar a conversa só com um olhar?",
  "Quem tem mais chances de aceitar um convite de viagem de última hora a dois?",
  "Quem tem mais chances de puxar a roda da Garrafa Hot na próxima festa?",
  "Quem tem mais chances de colecionar as melhores histórias +18 da comunidade?",
  "Quem tem mais chances de topar um dark room por pura curiosidade?",
  "Quem tem mais chances de fazer massagem tântrica que vira outro nível?",
  "Quem tem mais chances de sair da festa acompanhado(a) antes mesmo da meia-noite?"
];

function embaralhar(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default {
  name: "quemtem",
  description: "Enquete no grupo: Quem tem mais chances de... (modo clássico ou +18)",
  commands: ["quemtem", "quemtemhot", "maischances", "quem"],
  usage: `${PREFIX}quemtem [hot]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    commandName,
    socket,
    remoteJid,
    isGroup,
    sendReply,
    sendPoll,
    sendReact,
    getGroupMetadata,
  }) => {
    const sub = (args[0] || "").toLowerCase().trim();
    const isHot = (commandName || "").toLowerCase() === "quemtemhot" || sub === "hot" || sub === "liberal" || sub === "+18";

    await sendReact("🗳️");

    const pergunta = drawFromDeck(
      remoteJid,
      isHot ? "quemtem-hot" : "quemtem-geral",
      isHot ? SITUACOES_HOT : SITUACOES_GERAIS
    );

    if (!isGroup) {
      return sendReply(
        `🗳️ *QUEM TEM MAIS CHANCES DE... (${isHot ? "HOT 🔥" : "CLÁSSICO"})*\n\n` +
        `👉 *${pergunta}*\n\n` +
        `_Use este comando em um grupo para gerar a enquete automática com membros!_`
      );
    }

    let candidatos = [];
    const nomesMap = new Map();

    const registrarNome = (num, nome) => {
      const n = String(nome || "").trim();
      if (num && n && !/^(membro|cliente)\b.*\(\d+\)$/i.test(n) && !nomesMap.has(num)) {
        nomesMap.set(num, n);
      }
    };
    try {
      for (const c of lerContatosGrupos()) {
        registrarNome(String(c?.jid || "").split(":")[0].split("@")[0], c?.nome);
        registrarNome(String(c?.fone || "").replace(/\D/g, ""), c?.nome);
      }
      for (const [k, p] of Object.entries(loadCreatorProfiles())) {
        registrarNome(String(k).replace(/\D/g, ""), p?.nomeArtistico);
        registrarNome(String(p?.jid || "").split("@")[0].replace(/\D/g, ""), p?.nomeArtistico);
      }
    } catch (_) {}

    try {
      let meta = null;
      if (typeof getGroupMetadata === "function") {
        meta = await getGroupMetadata(remoteJid);
      }
      if (!meta && socket?.groupMetadata) {
        meta = await socket.groupMetadata(remoteJid);
      }
      if (meta?.participants?.length) {
        candidatos = [];
        for (const p of meta.participants) {
          const id = p.id || p.jid || p;
          const num = String(id).split(":")[0].split("@")[0];
          let nome =
            nomesMap.get(num) ||
            nomesMap.get(String(p.phoneNumber || "").replace(/\D/g, "")) ||
            p.notify ||
            p.name ||
            "";
          if (!nome && String(id).endsWith("@lid")) {
            try {
              const pn = await socket.signalRepository?.lidMapping?.getPNForLID(id);
              if (pn) nome = nomesMap.get(String(pn).replace(/\D/g, "")) || "";
            } catch (_) {}
          }
          nome = String(nome || "").trim();
          // Só entra na enquete quem dá pra identificar pelo nome
          if (!nome || /^(membro|cliente)\b.*\(\d+\)$/i.test(nome)) continue;
          candidatos.push({ id, num, nome });
        }
      }
    } catch (err) {
      errorLog(`[QuemTem] Erro ao buscar groupMetadata: ${err.message}`);
    }

    const botNum = (socket?.user?.id || "").split(":")[0].split("@")[0];
    const elegiveis = candidatos.filter(
      (c) => c.num && c.num !== botNum && !isOptedOutFromGames(c.id)
    );

    const sorteados = embaralhar(elegiveis).slice(0, 4);

    if (sorteados.length >= 2 && typeof sendPoll === "function") {
      const mencoes = sorteados.map((s) => s.id);
      const listaIndicados = sorteados
        .map((s, i) => `${i + 1}. @${s.num} (${s.nome})`)
        .join("\n");

      await sendReply(
        `🗳️ *QUEM TEM MAIS CHANCES DE... ${isHot ? "🔥 (+18)" : "👀"}*\n\n` +
        `❓ *${pergunta}*\n\n` +
        `🎯 *Indicados da rodada:*\n${listaIndicados}\n\n` +
        `👇 _Vote na enquete abaixo!_`,
        mencoes
      );

      const nomesVistos = new Map();
      const opcoes = sorteados.map((s) => {
        const base = s.nome.slice(0, 95);
        const qtd = (nomesVistos.get(base) || 0) + 1;
        nomesVistos.set(base, qtd);
        return { optionName: qtd > 1 ? `${base} (${qtd})`.slice(0, 95) : base };
      });

      await sendPoll(
        `${isHot ? "🔥 " : "🗳️ "}${pergunta}`.slice(0, 250),
        opcoes,
        true
      );
      return;
    }

    return sendReply(
      `🗳️ *QUEM TEM MAIS CHANCES DE... ${isHot ? "🔥 (+18)" : "👀"}*\n\n` +
      `❓ *${pergunta}*\n\n` +
      `👇 _Marquem nos comentários quem é a cara dessa situação!_`
    );
  }
};
