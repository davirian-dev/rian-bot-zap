import { PREFIX } from "../../../config.js";
import { isOptedOutFromGames } from "../../../services/gameOptOut.js";
import { lerContatosGrupos } from "../../../services/groupMembersSaver.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { errorLog } from "../../../utils/logger.js";

const TEMAS_COLLAB = [
  "POV Encontro Secreto no Motel (luz baixa + sussurros)",
  "Bastidores + Entrevista Picante antes de apertar o REC",
  "Sensory Play com venda nos olhos e gelo/óleo quente",
  "Massagem Tântrica Nuru que foge do controle",
  "Ensaio fotográfico em frente ao espelho com iluminação neon",
  "Roleplay Temático (troca de papéis e dominação leve)",
  "Banho Quente / Chuveiro com vidro embaçado (prévias perfeitas)",
  "Desafio da Roleta de Posições ao vivo",
  "Morning Vibe (estética 100% caseira com luz natural)",
  "Dirty Talk + ASMR +18 focado em áudio limpo",
  "Lingerie & Dress Code escolhido por enquete dos fãs",
  "Jogo de Verdade ou Desafio valendo peça de roupa",
  "Noite na Hidro com espumante e clima de festa privê",
  "Teaser Cinematográfico de 30s estilo trailer pro X/VIP",
  "Brinquedo com Controle Remoto durante um bate-papo",
  "Cena no Carro / Garagem Privada com clima de adrenalina",
  "Collab de Reação & Q&A respondendo perguntas sem filtro",
  "Troca de Papéis (quem manda hoje é quem sempre obedece)",
  "Ensaio Couro, Renda & Salto Alto (alto ticket)",
  "After da Festa — gravado na madrugada sem roteiro"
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
  name: "matchcollab",
  description: "Sorteia 2 membros/perfis do grupo, sugere um tema de collab e abre enquete pro grupo votar",
  commands: ["matchcollab", "collabmatch", "parceria"],
  usage: `${PREFIX}matchcollab [@perfil1 @perfil2 opcional]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    socket,
    remoteJid,
    isGroup,
    mentions,
    sendReply,
    sendPoll,
    sendReact,
    getGroupMetadata,
  }) => {
    if (!isGroup) {
      return sendReply("⚠️ O *Match de Collabs* funciona dentro de grupos!");
    }

    await sendReact("🎬");

    const nomesMap = new Map();
    try {
      const contatosSalvos = lerContatosGrupos();
      for (const c of contatosSalvos) {
        if (c.id && c.nome) nomesMap.set(c.id.split(":")[0].split("@")[0], c.nome);
      }
    } catch (_) {}

    let dupla = [];

    if (mentions && mentions.length >= 2) {
      dupla = mentions.slice(0, 2).map((id) => {
        const num = String(id).split(":")[0].split("@")[0];
        return { id, num, nome: nomesMap.get(num) || `Perfil ${num.slice(-4)}` };
      });
    } else {
      let candidatos = [];
      try {
        let meta = null;
        if (typeof getGroupMetadata === "function") {
          meta = await getGroupMetadata(remoteJid);
        }
        if (!meta && socket?.groupMetadata) {
          meta = await socket.groupMetadata(remoteJid);
        }
        if (meta?.participants?.length) {
          candidatos = meta.participants.map((p) => {
            const id = p.id || p.jid || p;
            const num = String(id).split(":")[0].split("@")[0];
            const nome = p.notify || p.name || nomesMap.get(num) || `Membro ${num.slice(-4)}`;
            return { id, num, nome };
          });
        }
      } catch (err) {
        errorLog(`[MatchCollab] Erro ao buscar groupMetadata: ${err.message}`);
      }

      const botNum = (socket?.user?.id || "").split(":")[0].split("@")[0];
      const elegiveis = candidatos.filter(
        (c) => c.num && c.num !== botNum && !isOptedOutFromGames(c.id)
      );

      dupla = embaralhar(elegiveis).slice(0, 2);
    }

    if (dupla.length < 2) {
      return sendReply(
        `⚠️ Não encontrei 2 membros elegíveis para o sorteio.\n` +
        `Você pode marcar manualmente: *${PREFIX}matchcollab @user1 @user2*`
      );
    }

    const tema = drawFromDeck(remoteJid, "matchcollab-tema", TEMAS_COLLAB);
    const [p1, p2] = dupla;

    await sendReply(
      `🎬 *MATCH DE COLLABS — CLUB CASALZAUM* 🔥\n\n` +
      `🤝 *Dupla Sorteada:*\n` +
      `• @${p1.num} (${p1.nome})\n` +
      `• @${p2.num} (${p2.nome})\n\n` +
      `💡 *Sugestão de Tema/Ensaio:*\n` +
      `_"${tema}"_\n\n` +
      `👇 _E aí grupo, essa parceria daria bom? Votem na enquete abaixo!_`,
      [p1.id, p2.id]
    );

    if (typeof sendPoll === "function") {
      await sendPoll(
        `🎬 Collab ${p1.nome} x ${p2.nome}: Daria bom?`.slice(0, 250),
        [
          { optionName: "🔥 Com certeza! Já podem gravar!" },
          { optionName: "😈 Química absurda, eu assinava!" },
          { optionName: "🎥 Só se tiver bastidores sem filtro" },
          { optionName: "😂 Melhor ficarem só na resenha" }
        ],
        true
      );
    }
  }
};
