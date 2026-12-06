import { PREFIX } from "../../config.js";
import { CLUB_CATALOG } from "../../config/clubCatalog.js";

export default {
  name: "site",
  description: "Links oficiais do Club Casalzaum e redes sociais",
  commands: ["site", "link", "links", "oficial", "portal"],
  usage: `${PREFIX}site`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ sendReply, sendReact }) => {
    await sendReact("🌐");

    const mensagem = 
`👑 *CLUB CASALZAUM • CANAIS & LINKS OFICIAIS* 🔞

Acesse nossos portais oficiais com segurança e certificado SSL:

🌐 *Site Oficial do Club:*
https://clubcasalzaum.vercel.app

📸 *Instagram Oficial do Club:*
https://www.instagram.com/clubcasalzaum
_(@clubcasalzaum - Novidades da comunidade)_

👩‍❤️‍👨 *Instagram Oficial dos Fundadores:*
https://www.instagram.com/casalzaumofc
_(@casalzaumofc - Lifestyle e bastidores)_

🔞 *Portaria Club Casal no Telegram (+18):*
https://t.me/+mRdx7YbjWwk5ZGVh

🎵 *TikTok Oficial:*
https://www.tiktok.com/@casalzauum

🔗 *Central Oficial de Links & Redes:*
https://clubcasalzaum.vercel.app/links/

🎁 *Pix Anônimo & Mimos (LivePix - 100% Sigilo):*
https://livepix.gg/casalzaumofc

---
🛡️ *Aviso de Segurança:* Nunca confie em contas secundárias ou pessoas cobrando valores em chave PIX diferente de *${CLUB_CATALOG.pix.casalzaum.chave} (${CLUB_CATALOG.pix.casalzaum.titular})*. Nosso ambiente é blindado e monitorado!`;

    await sendReply(mensagem);
  },
};
