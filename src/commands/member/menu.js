import fs from "node:fs";
import path from "node:path";
import { ACTIVE_PROFILE, ASSETS_DIR, PREFIX } from "../../config.js";
import { menuMessage } from "../../menu.js";

export default {
  name: "menu",
  description: "Menu de comandos",
  commands: ["menu", "help"],
  usage: `${PREFIX}menu`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendSuccessReact, sendImageFromFile }) => {
    await sendSuccessReact();

    const preferredImage = ACTIVE_PROFILE.menu?.image || "takeshi-bot.png";
    const preferredPath = path.join(ASSETS_DIR, "images", preferredImage);
    const fallbackPath = path.join(ASSETS_DIR, "images", "takeshi-bot.png");
    const file = fs.existsSync(preferredPath) ? preferredPath : fallbackPath;

    await sendImageFromFile(file, `\n\n${menuMessage(remoteJid)}`);
  },
};
