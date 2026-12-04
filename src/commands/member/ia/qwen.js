import fs from "node:fs";
import { PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { textAIModel } from "../../../services/spider-x-api.js";
import { getRandomNumber } from "../../../utils/index.js";

async function extractOptionalImageDataUrl(isImage, downloadImage, webMessage) {
  if (!isImage) return null;
  const fileName = `ai-${getRandomNumber(10_000, 99_999)}`;
  const filePath = await downloadImage(webMessage, fileName);
  try {
    const buffer = fs.readFileSync(filePath);
    return `data:image/jpeg;base64,${buffer.toString("base64")}`;
  } finally {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
}

export default {
  name: "qwen",
  description: "Use a inteligência artificial Qwen3.8 Flash (texto + imagem opcional)!",
  commands: ["qwen", "qwen38", "qwen-3-8"],
  usage: `${PREFIX}qwen <pergunta> (pode marcar ou enviar uma imagem)`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    fullArgs,
    isImage,
    downloadImage,
    webMessage,
    sendSuccessReply,
    sendWaitReply,
  }) => {
    const text = fullArgs?.trim();

    if (!text) {
      throw new InvalidParameterError(
        "Você precisa me dizer o que eu devo responder!",
      );
    }

    await sendWaitReply();

    const image = await extractOptionalImageDataUrl(isImage, downloadImage, webMessage);
    const responseText = await textAIModel("qwen3-8-flash", text, { image });

    await sendSuccessReply(responseText);
  },
};
