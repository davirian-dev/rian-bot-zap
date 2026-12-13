import { PREFIX } from "../../config.js";
import { loadLeveling, saveLeveling } from "../../services/levelingService.js";
export default {
  name: "leveling",
  description: "Liga/desliga XP por mensagem no grupo",
  commands: ["leveling"],
  usage: `${PREFIX}leveling 1`,
  handle: async ({ args, remoteJid, sendReply }) => {
    const d = loadLeveling();
    d.enabled[remoteJid] = args[0] === "1";
    saveLeveling(d);
    await sendReply(d.enabled[remoteJid] ? "⭐ Leveling ligado! 1 XP por mensagem (máx. a cada 30s)." : "⭐ Leveling desligado.");
  },
};
