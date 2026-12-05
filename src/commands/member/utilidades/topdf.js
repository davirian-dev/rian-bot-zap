import { PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { convertImageToPdf } from "../../../services/imageToPdf.js";
import { getRandomName, removeFileIfExists } from "../../../utils/index.js";

function sanitizeFileName(raw) {
  const clean = String(raw || "")
    .trim()
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9À-ÿ _-]/g, "")
    .trim()
    .slice(0, 60);
  return `${clean || "documento"}.pdf`;
}

export default {
  name: "topdf",
  description: "Converte uma imagem em arquivo PDF",
  commands: ["topdf", "img2pdf", "imagempdf"],
  usage: `${PREFIX}topdf [nome-opcional] (respondendo ou enviando uma imagem)`,
  /**
   * @param {CommandHandleProps} props
   * @returns {Promise<void>}
   */
  handle: async ({
    isImage,
    fullArgs,
    prefix,
    webMessage,
    downloadImage,
    sendDocumentFromFile,
    sendWaitReact,
    sendSuccessReact,
    sendErrorReply,
  }) => {
    const p = prefix || PREFIX;

    if (!isImage) {
      throw new InvalidParameterError(
        `Envie ou responda uma imagem com *${p}topdf*!`,
      );
    }

    await sendWaitReact();

    let imagePath = null;
    let pdfPath = null;

    try {
      imagePath = await downloadImage(webMessage, getRandomName());
      pdfPath = await convertImageToPdf(imagePath);

      const fileName = sanitizeFileName(fullArgs);
      await sendSuccessReact();
      await sendDocumentFromFile(pdfPath, "application/pdf", fileName, true);
    } catch (err) {
      await sendErrorReply(
        `Erro ao converter imagem para PDF: ${err?.message || "falha interna"}`,
      );
    } finally {
      if (imagePath) removeFileIfExists(imagePath);
      if (pdfPath) removeFileIfExists(pdfPath);
    }
  },
};
