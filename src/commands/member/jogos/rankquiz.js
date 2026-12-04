import { PREFIX } from "../../../config.js";
import { getWeeklyQuizRanking } from "../../../services/quizRanking.js";
import { isGroup } from "../../../utils/index.js";

export default {
  name: "rankquiz",
  description: "Mostra o ranking semanal de pontos do !quiz e !quizliberal no grupo",
  commands: ["rankquiz", "topquiz", "rankingquiz"],
  usage: `${PREFIX}rankquiz`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendErrorReply, sendText, sendReact }) => {
    if (!isGroup(remoteJid)) {
      return await sendErrorReply("Este comando só pode ser usado em grupos.");
    }

    const ranking = getWeeklyQuizRanking(remoteJid, 10);
    if (ranking.length === 0) {
      return await sendErrorReply(
        `Ainda ninguém pontuou esta semana! Jogue com *${PREFIX}quiz* ou *${PREFIX}quizliberal*.`
      );
    }

    const medals = ["🥇", "🥈", "🥉"];
    const mentions = [];
    const lines = ranking.map((item, idx) => {
      const pos = medals[idx] || `${idx + 1}º`;
      if (item.jid) mentions.push(item.jid);
      const tag = item.jid ? `@${item.jid.split("@")[0]}` : item.name;
      return `${pos} ${tag} — *${item.points}* ponto(s)`;
    });

    await sendReact("🏆");
    await sendText(
      `🏆 *RANKING SEMANAL DO QUIZ* 🧠🔥\n\n` +
      `${lines.join("\n")}\n\n` +
      `_Acerte perguntas no *${PREFIX}quiz* ou *${PREFIX}quizliberal* para subir no pódio!_`,
      mentions
    );
  },
};
