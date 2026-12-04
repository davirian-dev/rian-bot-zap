import { PREFIX } from "../../../config.js";
import { lerContatosGrupos } from "../../../services/groupMembersSaver.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";
import { errorLog } from "../../../utils/logger.js";

const ITENS_SORTUDO = [
  "foi eleito(a) a pessoa mais cheirosa do grupo hoje! 🌸✨",
  "está com a sorte em 100%! As chances de rolar algo incrível esta semana são máximas! 🔥",
  "tem o olhar mais misterioso e sedutor da comunidade! 😏💎",
  "deve ganhar um drink pago no próximo encontro presencial! 🍸",
  "está irradiando uma energia que chamou a atenção de alguém secreto aqui! 👀💘",
  "deve compartilhar a melhor música da sua vida hoje no grupo! 🎶",
  "foi coroado(a) o(a) rei/rainha da resenha dessa semana! 👑🥂",
  "ganhou passe VIP imaginário para mandar a próxima pergunta de `!eununca`! 😈",
  "está com magnetismo absurdo hoje — se mandar um oi no PV, é gol na certa! 🎯🔥",
  "foi escolhido(a) como a pessoa mais perigosa depois de duas taças de vinho! 🍷😏",
  "recebeu o selo oficial de melhor química do grupo nesta rodada! 💘⚡",
  "tem cara de quem guarda os melhores segredos e histórias da madrugada! 🌙🤫",
  "foi sorteado(a) para receber 3 elogios sinceros da galera agora! 👏✨",
  "está oficialmente com a agenda abençoada para um encontro inesquecível! 🥂🔥",
  "levou o troféu de pessoa mais difícil de resistir quando entra no clima! 🏆🌶️",
  "tem direito de escolher quem vai responder a próxima rodada de `!vod`! 🎲",
  "está com sorte triplicada — vale até tentar a sorte no `!cassino` agora! 🎰🍀",
  "foi eleito(a) o(a) dono(a) da energia mais gostosa e leve do chat hoje! ✨💛",
  "ganhou o título de crush secreto de pelo menos duas pessoas aqui no grupo! 👀💘",
  "foi escolhido(a) pelos astros para puxar o brinde oficial da noite! 🍾🥂"
];

export default {
  name: "sortudo",
  description: "Sorteia um membro aleatório do grupo para uma premiação ou destaque",
  commands: ["sortudo", "escolhido", "sorte"],
  usage: `${PREFIX}sortudo`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    socket,
    remoteJid,
    isGroup,
    sendReply,
    sendReact,
    getGroupMetadata,
  }) => {
    if (!isGroup) {
      return sendReply(`⚠️ O sorteio deve ser realizado dentro de um grupo!`);
    }

    let participantes = [];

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
      errorLog(`[Sortudo] Aviso ao buscar groupMetadata: ${errMeta.message}`);
    }

    if (!participantes.length) {
      try {
        const contatosSalvos = lerContatosGrupos();
        participantes = contatosSalvos
          .filter((c) => c.grupoId === remoteJid && c.id)
          .map((c) => c.id);
      } catch (_) {}
    }

    if (participantes.length === 0) {
      return sendReply(`⚠️ Não foi possível obter os membros do grupo para o sorteio.`);
    }

    await sendReact("🎯");

    const escolhido = participantes[Math.floor(Math.random() * participantes.length)];
    const item = drawFromDeck(remoteJid, "sortudo-item", ITENS_SORTUDO);

    const jid = typeof escolhido === "string" ? escolhido : escolhido.id;
    const mencao = `@${jid.split("@")[0]}`;

    return sendReply(
      `🎯 *SORTEIO DO MEMBRO DESTAQUE* 🌟✨\n\n` +
      `O radar do bot girou e escolheu:\n` +
      `👉 ${mencao}!\n\n` +
      `🏆 *Veredito da Sorte:*\n` +
      `Você ${item}\n\n` +
      `_Mandem os parabéns para o nosso destaque da rodada!_ 👏🥂`,
      [jid]
    );
  },
};
