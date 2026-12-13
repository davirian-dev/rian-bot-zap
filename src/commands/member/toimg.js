import fs from "node:fs";
import path from "node:path";
import { PREFIX, TEMP_DIR } from "../../config.js";
import { getRandomName } from "../../utils/index.js";
export default {
  name: "toimg",
  description: "Transforma figurinha em imagem",
  commands: ["toimg", "figurinhapraimagem"],
  usage: `${PREFIX}toimg (respondendo uma figurinha)`,
  handle: async ({ isSticker, webMessage, downloadSticker, sendImageFromFile, sendErrorReply }) => {
    if (!isSticker) return sendErrorReply(`Responde uma figurinha com ${PREFIX}toimg`);
    const input = await downloadSticker(webMessage, getRandomName());
    if (!input) return sendErrorReply("Não consegui baixar a figurinha.");
    const sharp = (await import("sharp")).default;
    const output = path.resolve(TEMP_DIR, `${getRandomName()}.png`);
    await sharp(input).png().toFile(output);
    await sendImageFromFile(output, "🖼️ Figurinha virada imagem!");
    try { fs.unlinkSync(input); fs.unlinkSync(output); } catch {}
  },
};
