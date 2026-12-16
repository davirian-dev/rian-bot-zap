import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { iaLocalHabilitadaGlobal, ocrLocal } from "../../services/iaLocal.js";

export default {
  name: "comprovante",
  description: "Lê comprovante de Pix por OCR local e mostra valor/data encontrados",
  commands: ["comprovante", "lercomprovante"],
  usage: `${PREFIX}comprovante (envie ou responda a imagem do comprovante)`,
  handle: async ({ isImage, webMessage, downloadImage, sendReply, sendWaitReply, sendWarningReply }) => {
    if (!isImage) {
      throw new InvalidParameterError(
        "Envie este comando com a imagem do comprovante ou responda a imagem dele.",
      );
    }

    if (!iaLocalHabilitadaGlobal()) {
      return sendWarningReply(
        "🧾 A leitura automática de comprovante está em preparação neste bot (IA local ainda não ligada). " +
          "Por enquanto, confira o comprovante manualmente — não vou inventar valor que não li.",
      );
    }

    await sendWaitReply("Lendo comprovante...");
    const { getRandomName } = await import("../../utils/index.js");
    const caminho = await downloadImage(webMessage, getRandomName());
    if (!caminho) return sendWarningReply("Não consegui baixar a imagem do comprovante.");
    const fs = await import("node:fs");
    let texto = null;
    try {
      if (process.env.IA_OCR_URL) {
        texto = await ocrLocal(await fs.promises.readFile(caminho));
      } else {
        // OCR local já existente na VPS (mesmo motor do !ocr)
        const { execFile } = await import("node:child_process");
        const { promisify } = await import("node:util");
        const { stdout } = await promisify(execFile)("tesseract", [caminho, "stdout", "-l", "por"], {
          timeout: 60000,
        });
        texto = stdout.trim();
      }
    } finally {
      try { fs.unlinkSync(caminho); } catch {}
    }
    if (!texto) {
      return sendWarningReply("Não consegui ler texto nessa imagem. Tente uma foto mais nítida do comprovante.");
    }

    const valor = texto.match(/R\$\s*[\d.]+,\d{2}/)?.[0];
    const data = texto.match(/\d{2}\/\d{2}\/\d{4}/)?.[0];
    return sendReply(
      `🧾 *COMPROVANTE LIDO*\n` +
        (valor ? `💰 Valor encontrado: *${valor}*\n` : "💰 Valor: não identificado no texto\n") +
        (data ? `📅 Data encontrada: *${data}*\n` : "📅 Data: não identificada no texto\n") +
        `\n_Confira sempre no app do banco antes de liberar qualquer coisa._`,
    );
  },
};
