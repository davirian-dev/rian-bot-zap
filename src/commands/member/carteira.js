import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";
import { loadEco, saveEco, conta } from "../../services/economiaClub.js";
import { ehGrupoFutGamer, obterAtividadeJogadorFutGamer } from "../../services/futgamer.js";
export default {
  name: "carteira",
  description: "Suas moedas do Club",
  commands: ["carteira", "moedas", "saldo"],
  usage: `${PREFIX}carteira`,
  handle: async ({ remoteJid, userLid, sendReply }) => {
    if (ehGrupoFutGamer(remoteJid)) {
      const atividade = obterAtividadeJogadorFutGamer(userLid);
      await sendReply(
        `👛 *Carteira FutGamer*\n🪙 Moedas: *${atividade.moedas}*\n\nGanha com ${PREFIX}daily (1x por dia) nas salas FutGamer.`,
      );
      return;
    }
    const d = loadEco(); const c = conta(d, onlyNumbers(userLid)); saveEco(d);
    await sendReply(`👛 *Carteira do Club*\n🪙 Moedas: *${c.moedas}*\n\nGanha com ${PREFIX}trabalhar (1x por hora) e aposta na ${PREFIX}roleta.`);
  },
};
