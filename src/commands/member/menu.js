import path from "node:path";
import { ASSETS_DIR, PREFIX } from "../../config.js";
import { menuListPayload, menuMessage } from "../../menu.js";

export default {
  name: "menu",
  description: "Menu de comandos (lista tocável; !menu texto = texto puro)",
  commands: ["menu", "help", "menucliente"],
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

    // No PV a lista interativa nao renderiza (so a reacao aparece):
    // responde onde chamou, com imagem+texto. Lista tocavel so em grupo.
    const ehGrupo = remoteJid?.endsWith("@g.us");
    if (ehGrupo && !querTexto && typeof sendList === "function") {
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
