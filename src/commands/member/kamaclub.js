import { PREFIX } from "../../config.js";

export default {
  name: "kamaclub",
  description: "Envia os links oficiais do Club Casalzaum e KamaClub (+18).",
  commands: ["kamaclub", "app", "links-casal"],
  usage: `${PREFIX}kamaclub`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ sendText }) => {
    await sendText(
      `🔥 *CLUB CASALZAUM & KAMACLUB (+18)* 🔥

📱 *App KamaClub (PWA):*
https://kamaclub-casalzaum.vercel.app

💎 *Casalzaum VIP (+18 Direto):*
https://casalzaumofcvip.vercel.app

🏠 *Club Casalzaum (Comunidade):*
https://clubcasalzaum.vercel.app

🔗 *Bio Oficial (Redes):*
https://casalzaumofc.vercel.app/links`
    );
  },
};
