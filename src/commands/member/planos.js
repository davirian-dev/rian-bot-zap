import { PREFIX } from "../../config.js";
import { CLUB_CATALOG } from "../../config/clubCatalog.js";

export default {
  name: "planos",
  description: "Valores e chave PIX para entrada de homens solteiros",
  commands: ["planos", "pix", "solteiro", "taxa", "pagar"],
  usage: `${PREFIX}planos`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ sendReply, sendReact }) => {
    await sendReact("💎");

    const chavePix = CLUB_CATALOG.pix.casalzaum.chave; // Chave PIX oficial Casalzaum

    const mensagem = 
`👑 *CLUB CASALZAUM - TAXA DE ENTRADA SOLTEIRO* 🔞
🔥 *OFERTA ESPECIAL BLACK FRIDAY ATIVA!*

Para mantermos o equilíbrio de gênero, segurança e um ambiente com casais e mulheres reais, a entrada de homens solteiros exige taxa única de adesão (sem cobranças mensais automáticas):

💎 *1. Passe Semestral Black (6 Meses de Acesso):*
• De ~R$ 97,00~ por apenas *R$ 67,00 à vista* (30% OFF)
👉 Pagar com Cartão de Crédito ou Pix: https://mpago.la/1oCKtkw

💎 *2. Membro VIP Black (12 Meses de Acesso + Bônus):*
• De ~R$ 167,00~ por apenas *R$ 117,00 à vista* (R$ 50 de Desconto)
👉 Pagar com Cartão de Crédito ou Pix: https://mpago.la/14fvgxf

---
🔒 *DADOS PARA PAGAMENTO DIRETO VIA PIX:*
• *Tipo de Chave:* E-mail
• *Chave PIX:* \`${chavePix}\`
• *Identificação na Fatura:* 100% Discreta (Sem menção a clube ou conteúdo adulto)

---
⚠️ *O QUE FAZER APÓS O PAGAMENTO:*
1. Envie o *comprovante do PIX ou do Mercado Pago* aqui neste chat.
2. Envie uma *foto segurando um papel com a data de hoje* e o nome *Club Casalzaum* (regra anti-fake inegociável).

Assim que enviado, a administração aprovará seu perfil e liberará seu acesso imediato à Comunidade no WhatsApp (12 subgrupos) e ao canal de Prévias +18 no Telegram!`;

    await sendReply(mensagem);
  },
};
