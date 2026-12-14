import path from "node:path";
import { ASSETS_DIR, PREFIX } from "../../config.js";
import { menuListPayload, menuMessage } from "../../menu.js";

export default {
  name: "menu",
  description: "Menu de comandos (lista tocável; !menu texto = texto puro)",
  commands: ["menu", "help"],
  usage: `${PREFIX}menu`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    remoteJid,
    fullArgs,
    sendSuccessReact,
    sendImageFromFile,
    sendList,
  }) => {
    await sendSuccessReact();

    const querTexto = String(fullArgs || "")
      .trim()
      .toLowerCase()
      .startsWith("texto");

    if (!querTexto && typeof sendList === "function") {
      try {
        await sendList(menuListPayload(remoteJid));
        return;
      } catch {
        // Lista falhou no envio/aparelho: cai pro menu de texto abaixo.
      }
    }

    const file = path.join(ASSETS_DIR, "images", "takeshi-bot.png");
    await sendImageFromFile(file, `\n\n${menuMessage(remoteJid)}`);
  },
};
