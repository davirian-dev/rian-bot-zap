import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";
import { loadEco, saveEco, conta } from "../../services/economiaClub.js";
export default {
  name: "carteira",
  description: "Suas moedas do Club",
  commands: ["carteira", "moedas", "saldo"],
  usage: `${PREFIX}carteira`,
  handle: async ({ userLid, sendReply }) => {
    const d = loadEco(); const c = conta(d, onlyNumbers(userLid)); saveEco(d);
    await sendReply(`👛 *Carteira do Club*\n🪙 Moedas: *${c.moedas}*\n\nGanha com ${PREFIX}trabalhar (1x por hora) e aposta na ${PREFIX}roleta.`);
  },
};
