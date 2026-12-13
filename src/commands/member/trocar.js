import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";
import { loadEco, saveEco, conta } from "../../services/economiaClub.js";
export default {
  name: "trocar",
  description: "Troca moedas por destaque no Jornal do Club",
  commands: ["trocar", "resgatar"],
  usage: `${PREFIX}trocar destaque`,
  handle: async ({ userLid, fullArgs, sendReply, sendErrorReply }) => {
    if (!(fullArgs || "").toLowerCase().includes("destaque")) {
      return sendReply(`🪙 *Troca de moedas*\n⭐ Destaque no Jornal do Club: *500 moedas*\nUsa: ${PREFIX}trocar destaque`);
    }
    const d = loadEco(); const c = conta(d, onlyNumbers(userLid));
    if (c.moedas < 500) return sendErrorReply(`Faltam ${500 - c.moedas} moedas. Saldo: ${c.moedas}. Trabalha com ${PREFIX}trabalhar!`);
    c.moedas -= 500; c.destaqueJornal = (c.destaqueJornal || 0) + 1; saveEco(d);
    await sendReply(`⭐ *Destaque resgatado!* Você entra em destaque na próxima edição do Jornal do Club 📰\nSaldo: *${c.moedas} moedas*`);
  },
};
