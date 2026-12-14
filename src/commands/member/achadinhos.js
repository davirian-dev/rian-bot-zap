import { PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import { loadWeeklyOffers } from "../admin/oferta.js";

// Vitrine de afiliados pro membro: mostra o catálogo que o admin
// cadastrou com !oferta add (link de comissão do Mercado Livre) e
// que o drop automático dispara. Shopee entra no mesmo catálogo
// quando o admin roda !oferta auto (precisa das credenciais de
// afiliado no .env — detalhe só no menudono). Nenhum link de
// comissão é inventado aqui: só aparece o que foi cadastrado.
export default {
  name: "achadinhos",
  description: "Ofertas e achadinhos com link de afiliado (ML/Shopee)",
  commands: ["achadinhos", "promocoes"],
  usage: `${PREFIX}achadinhos`,
  handle: async ({ remoteJid, sendReply }) => {
    const p = getPrefix(remoteJid);
    const ofertas = loadWeeklyOffers().filter((o) => o.url || o.text);
    if (!ofertas.length) {
      return sendReply(
        `🏷️ Nenhum achadinho no catálogo agora — volta daqui a pouco!\n\n` +
          `🛍️ Enquanto isso, vê a loja: *${p}loja*`,
      );
    }
    const linhas = ofertas
      .slice(0, 10)
      .map((o, i) => {
        if (o.title && o.url) {
          const preco = o.price ? ` — *${o.price}*` : "";
          const off = Number(o.discount) >= 5 ? ` *(${o.discount}% OFF)*` : "";
          return `${i + 1}. 🔥 *${o.title}*${preco}${off}\n👉 ${o.url}`;
        }
        return `${i + 1}. ${o.text || o.url || ""}`;
      })
      .join("\n\n");
    return sendReply(
      `🏷️ *ACHADINHOS & OFERTAS* 🔥\n\n${linhas}\n\n` +
        `_Comprando pelo link, tu ajuda o bot a continuar no ar — sem pagar nada a mais._\n` +
        `🛍️ Loja do bot: *${p}loja*`,
    );
  },
};
