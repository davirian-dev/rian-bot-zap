import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";
import { loadLeveling, saveLeveling, nivelDe } from "../../services/levelingService.js";
export default {
  name: "level",
  description: "Seu nível e XP no Club",
  commands: ["level", "nivel", "xp"],
  usage: `${PREFIX}level`,
  handle: async ({ userLid, sendReply }) => {
    const d = loadLeveling(); const xp = d.users[onlyNumbers(userLid)]?.xp || 0;
    const { nivel, falta } = nivelDe(xp);
    await sendReply(`⭐ *Seu nível no Club*\nNível: *${nivel}*\nXP total: *${xp}*\nFaltam *${falta} XP* pro nível ${nivel + 1}`);
  },
};
