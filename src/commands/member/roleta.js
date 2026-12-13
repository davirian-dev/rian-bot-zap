import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";
import { loadEco, saveEco, conta } from "../../services/economiaClub.js";
export default {
  name: "roleta",
  description: "Aposta moedas do Club na roleta",
  commands: ["roleta", "apostar"],
  usage: `${PREFIX}roleta 20`,
  handle: async ({ userLid, args, sendReply, sendErrorReply }) => {
    const aposta = parseInt(args[0], 10);
    if (!aposta || aposta < 1) return sendErrorReply(`Usa assim: ${PREFIX}roleta 20`);
    const d = loadEco(); const c = conta(d, onlyNumbers(userLid));
    if (c.moedas < aposta) return sendErrorReply(`Saldo insuficiente: ${c.moedas} moedas. Trabalha com ${PREFIX}trabalhar.`);
    const ganhou = Math.random() < 0.45;
    c.moedas += ganhou ? aposta : -aposta; saveEco(d);
    await sendReply(ganhou ? `🎡 *GANHOU!* +${aposta} moedas 🪙\nSaldo: *${c.moedas}*` : `🎡 Perdeu ${aposta} moedas 😅\nSaldo: *${c.moedas}*`);
  },
};
