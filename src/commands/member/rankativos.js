import { PREFIX } from "../../config.js";
import { lerAtividadeMembros } from "../../services/groupActivityTracker.js";
import { isGroup, onlyNumbers } from "../../utils/index.js";

export default {
  name: "rankativos",
  description: "Lista o Top 10 membros mais ativos da semana no grupo",
  commands: ["rankativos", "topativos", "ranking"],
  usage: `${PREFIX}rankativos [5 ou 10]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    socket,
    remoteJid,
    sendErrorReply,
    sendText,
    sendReact,
  }) => {
    if (!isGroup(remoteJid)) {
      return await sendErrorReply("Este comando só pode ser usado em grupos.");
    }

    const limit = args[0] === "5" ? 5 : 10;
    const atividade = lerAtividadeMembros();
    const metadata = await socket.groupMetadata(remoteJid);

    const participantByDigits = new Map();
    for (const p of metadata?.participants || []) {
      const digits = onlyNumbers(p.id);
      if (digits) participantByDigits.set(digits, p.id);
    }

    const ranked = Object.values(atividade)
      .filter((reg) => reg && reg.mensagensSemana > 0 && participantByDigits.has(reg.fone))
      .sort((a, b) => (b.mensagensSemana || 0) - (a.mensagensSemana || 0))
      .slice(0, limit);

    if (ranked.length === 0) {
      return await sendErrorReply(
        "Ainda não há atividade semanal suficiente registrada neste grupo."
      );
    }

    const medals = ["🥇", "🥈", "🥉"];
    const mentions = [];
    const lines = ranked.map((reg, index) => {
      const jid = participantByDigits.get(reg.fone);
      mentions.push(jid);
      const pos = medals[index] || `${index + 1}º`;
      return `${pos} @${jid.split("@")[0]} — *${reg.mensagensSemana}* msgs na semana (${reg.totalMensagens} total)`;
    });

    await sendReact("🏆");

    await sendText(
      `🏆 *TOP ${ranked.length} MAIS ATIVOS DA SEMANA* 🔥\n\n` +
      `${lines.join("\n")}\n\n` +
      `_Use *${PREFIX}perfil* para ver sua patente individual._`,
      mentions
    );
  },
};
