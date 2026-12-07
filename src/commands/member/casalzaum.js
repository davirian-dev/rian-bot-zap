import fs from "node:fs";
import path from "node:path";
import { ASSETS_DIR, PREFIX } from "../../config.js";
import { CLUB_CATALOG } from "../../config/clubCatalog.js";

const COUPLE_PHOTO_PATH = path.join(ASSETS_DIR, "images", "apresentacao-casal.jpg");

export default {
  name: "casalzaum",
  description: "Apresentação oficial de Davi & Mari (Casalzaum), ADMs do Club Casalzaum, com foto e redes sociais",
  commands: ["casalzaum", "adms", "donos", "anfitrioes", "apresentacao"],
  usage: `${PREFIX}casalzaum`,

  handle: async ({ sendImageFromFile, sendReply, sendReact }) => {
    await sendReact("👑");

    const caption =
`👑 *PRAZER, SOMOS DAVI & MARI — CASALZAUM!* 🥂✨

Somos um casal real de *Salvador/BA*, criadores e *ADMs oficiais do Club Casalzaum*.

🛡️ *NOSSO PAPEL POR AQUI:*
• Cuidar da triagem anti-fake e manter os grupos leves, seguros e respeitosos para todo mundo.
• Organizar a comunidade, os encontros/resenhas e garantir que as regras sejam cumpridas.
• Precisou de ajuda, teve alguma dúvida ou alguém invadiu seu privado sem permissão? Pode chamar a gente direto no PV com print que resolvemos na hora com sigilo total.

📲 *NOSSAS REDES & LINKS OFICIAIS:*
• *Instagram:* ${CLUB_CATALOG.links.instagram}
• *TikTok:* ${CLUB_CATALOG.links.tiktok}
• *Portal do Clube:* ${CLUB_CATALOG.links.portal}
• *Central de Links:* ${CLUB_CATALOG.links.centralLinks}
• *Vitrine VIP (+18):* ${CLUB_CATALOG.links.vitrineVip}
• *Canal Free no Telegram:* ${CLUB_CATALOG.links.canalFreeTelegram}

📚 *Comandos úteis:* \`${PREFIX}regras\` | \`${PREFIX}pv\` | \`${PREFIX}meioliberal\` | \`${PREFIX}vip\`

Sejam muito bem-vindos ao *Club Casalzaum* — fiquem à vontade, respeitem os limites de todos e curtam bastante! 🔥`;

    if (fs.existsSync(COUPLE_PHOTO_PATH)) {
      await sendImageFromFile(COUPLE_PHOTO_PATH, caption);
      return;
    }

    await sendReply(caption);
  },
};
