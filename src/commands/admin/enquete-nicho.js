import { PREFIX } from "../../config.js";
import { findNichePollByQuery, NICHE_POLLS, pickNextNichePoll } from "../../services/nichePolls.js";

const lastUsedByGroup = new Map();

export default {
  name: "enquetenicho",
  description: "Dispara uma enquete interativa (múltipla escolha) do nicho liberal no grupo atual",
  commands: ["enquetenicho", "enqueteliberal", "pollhot"],
  usage: `${PREFIX}enquetenicho [fetiches | lista | tema]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, fullArgs, remoteJid, sendPoll, sendReply }) => {
    const query = (fullArgs || args.join(" ") || "").trim();

    if (query.toLowerCase() === "lista") {
      const lista = NICHE_POLLS.map((p) => `• *${p.id}* — ${p.name}`).join("\n");
      return sendReply(
        `🗳️ *ENQUETES DO NICHO DISPONÍVEIS:*\n\n${lista}\n\n` +
          `💡 _Use *${PREFIX}enquetenicho <id>* ou só *${PREFIX}enquetenicho* para sortear a próxima._`,
      );
    }

    let selected = query ? findNichePollByQuery(query) : null;
    if (query && !selected) {
      return sendReply(
        `⚠️ Não encontrei enquete com "${query}". Use *${PREFIX}enquetenicho lista* para ver as opções.`,
      );
    }

    if (!selected) {
      const used = lastUsedByGroup.get(remoteJid) || [];
      const { poll, resetUsed } = pickNextNichePoll("geral", used);
      selected = poll;
      lastUsedByGroup.set(remoteJid, resetUsed ? [poll.id] : [...used, poll.id]);
    }

    const options = selected.values.map((optionName) => ({ optionName }));
    await sendPoll(selected.name, options, Boolean(selected.singleChoice));
  },
};
