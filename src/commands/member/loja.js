import { PREFIX } from "../../config.js";
export default {
  name: "loja",
  description: "Loja do Club: entrada, VIP Black e e-book",
  commands: ["loja", "comprar", "assinatura", "planos"],
  usage: `${PREFIX}loja`,
  handle: async ({ sendReply }) => {
    await sendReply(
      `🛍️ *LOJA DO CLUB CASALZAUM*\n\n` +
      `🥂 *Casal e solteira: GRÁTIS* — só fazer a triagem\n` +
      `👨 *Homem solteiro semestral:* R$ 67\n` +
      `🖤 *Homem solteiro anual VIP Black:* R$ 117 (e-books inclusos)\n` +
      `📖 *E-book Manual do Homem Solteiro:* R$ 47\n\n` +
      `💳 Pagamento via Pix no PV da administração, com comprovante na triagem.\n` +
      `🌐 clubcasalzaum.vercel.app\n\n` +
      `_Chama a administração no privado pra fechar a sua!_`
    );
  },
};
