import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";
import { loadLeveling, saveLeveling, nivelDe } from "../../services/levelingService.js";
import { ehGrupoFutGamer, obterAtividadeJogadorFutGamer, patenteFutGamer } from "../../services/futgamer.js";
export default {
  name: "level",
  description: "Seu nível e XP no Club",
  commands: ["level", "nivel", "xp"],
  usage: `${PREFIX}level`,
  handle: async ({ remoteJid, userLid, sendReply }) => {
    if (ehGrupoFutGamer(remoteJid)) {
      const atividade = obterAtividadeJogadorFutGamer(userLid);
      const { falta } = nivelDe(atividade.xp);
      const patente = patenteFutGamer(atividade.total);
      await sendReply(
        `⭐ *Seu nível na FutGamer*\nPatente: *${patente.rotulo}*\nNível: *${atividade.nivel}*\nXP total: *${atividade.xp}*\nFaltam *${falta} XP* pro nível ${atividade.nivel + 1}\n🪙 Moedas FutGamer: *${atividade.moedas}*`,
      );
      return;
    }
    const d = loadLeveling(); const xp = d.users[onlyNumbers(userLid)]?.xp || 0;
    const { nivel, falta } = nivelDe(xp);
    await sendReply(`⭐ *Seu nível no Club*\nNível: *${nivel}*\nXP total: *${xp}*\nFaltam *${falta} XP* pro nível ${nivel + 1}`);
  },
};
