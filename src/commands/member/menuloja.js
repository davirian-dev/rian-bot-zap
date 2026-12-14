import { BOT_NAME, PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";

// Aba temática demonstrável do lote dinheiro: loja, ofertas de
// afiliado e renovação. Pedidos/config/token ficam no menudono.
export default {
  name: "menuloja",
  description: "Menu Loja & Ofertas: catálogo Pix, achadinhos e renovação",
  commands: ["menuloja", "menudinheiro"],
  usage: `${PREFIX}menuloja`,
  handle: async ({ remoteJid, sendReply }) => {
    const p = getPrefix(remoteJid);
    await sendReply(
      `🛍️ *MENU LOJA & OFERTAS — ${BOT_NAME.toUpperCase()}*\n\n` +
        `╭━━⪩ 🛒 LOJA NO WHATSAPP ⪨━━\n` +
        `▢ • *${p}loja* ➔ Catálogo tocável (preço, foto e descrição)\n` +
        `▢ • *${p}loja ver N* ➔ Detalhe do produto\n` +
        `▢ • *${p}loja add N* ➔ Põe no carrinho\n` +
        `▢ • *${p}carrinho* ➔ Itens e total do teu carrinho\n` +
        `▢ • *${p}loja finalizar* ➔ Checkout Pix (QR + copia-e-cola)\n` +
        `▢ • *${p}pagamento* ➔ Status do pedido (libera automático ao pagar)\n` +
        `╰━━─「🛒」─━━\n\n` +
        `╭━━⪩ 🏷️ ACHADINHOS & AFILIADOS ⪨━━\n` +
        `▢ • *${p}achadinhos* ➔ Ofertas com link de afiliado (ML/Shopee)\n` +
        `╰━━─「🏷️」─━━\n\n` +
        `╭━━⪩ 🔑 ALUGUEL DO BOT ⪨━━\n` +
        `▢ • *${p}renovar* ➔ Status e renovação do aluguel via Pix\n` +
        `╰━━─「🔑」─━━\n\n` +
        `👉 Voltar: *${p}menu*`,
    );
  },
};
