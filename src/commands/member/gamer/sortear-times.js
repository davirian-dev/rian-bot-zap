import { PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { getPrefix } from "../../../utils/database.js";

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default {
  name: "sortear-times",
  module: "gamer",
  description: "Divide jogadores mencionados ou listados em 2 times aleatórios",
  commands: ["sorteartimes", "x5", "times"],
  usage: `${PREFIX}sorteartimes @p1 @p2 ... ou nomes separados por vírgula`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, remoteJid, webMessage, sendReply }) => {
    const p = getPrefix(remoteJid);
    const mentioned =
      webMessage?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    let players = [];
    let mentions = [];

    if (mentioned.length >= 2) {
      mentions = Array.from(new Set(mentioned));
      players = mentions.map((jid) => `@${jid.split("@")[0]}`);
    } else {
      const raw = String(fullArgs || "").trim();
      const splitByComma = raw.includes(",")
        ? raw.split(",")
        : raw.split(/\s+/);
      players = splitByComma.map((s) => s.trim()).filter(Boolean);
    }

    if (players.length < 2) {
      throw new InvalidParameterError(
        `Informe pelo menos 2 jogadores!\nExemplo: *${p}sorteartimes Davi, Lucas, Pedro, João*`,
      );
    }

    const shuffled = shuffle(players);
    const mid = Math.ceil(shuffled.length / 2);
    const teamA = shuffled.slice(0, mid);
    const teamB = shuffled.slice(mid);

    await sendReply(
      `⚔️ *TIMES SORTEADOS*\n\n` +
        `🔵 *TIME A (${teamA.length}):*\n${teamA.map((n, i) => `${i + 1}. ${n}`).join("\n")}\n\n` +
        `🔴 *TIME B (${teamB.length}):*\n${teamB.map((n, i) => `${i + 1}. ${n}`).join("\n")}`,
      mentions,
    );
  },
};
