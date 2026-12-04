import { downloadContentFromMessage } from "baileys";
import { PREFIX } from "../../config.js";
import { InvalidParameterError, WarningError } from "../../errors/index.js";
import { errorLog } from "../../utils/logger.js";
import {
  extractAnyMediaFromMessageObj,
  getCachedViewOnceMedia,
  hasValidMediaKey,
} from "../../utils/viewOnceCache.js";

function extractContextInfo(webMessage) {
  const msg = webMessage?.message;
  if (!msg) return null;
  return (
    msg.extendedTextMessage?.contextInfo ||
    msg.imageMessage?.contextInfo ||
    msg.videoMessage?.contextInfo ||
    msg.ephemeralMessage?.message?.extendedTextMessage?.contextInfo ||
    null
  );
}

async function downloadBufferFromContent(content, mediaType) {
  const stream = await downloadContentFromMessage(content, mediaType);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export default {
  name: "revelar",
  description: "Revela uma imagem, vídeo ou áudio com visualização única",
  commands: ["revelar", "revela", "rv", "reveal"],
  usage: `${PREFIX}revelar (responda à imagem/vídeo/áudio de visualização única)`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    webMessage,
    sendSuccessReact,
    sendWaitReact,
    sendImageFromBuffer,
    sendVideoFromBuffer,
    sendAudioFromBuffer,
  }) => {
    const contextInfo = extractContextInfo(webMessage);
    const quotedMessage = contextInfo?.quotedMessage;
    const stanzaId = contextInfo?.stanzaId;

    // 1. Tenta extrair direto da mensagem enviada ou da mensagem citada
    const directExtracted = extractAnyMediaFromMessageObj(webMessage?.message);
    const quotedExtracted = extractAnyMediaFromMessageObj(quotedMessage);
    const cachedEntry = stanzaId ? getCachedViewOnceMedia(stanzaId) : null;

    let target = null;

    if (quotedExtracted && hasValidMediaKey(quotedExtracted.content)) {
      target = quotedExtracted;
    } else if (cachedEntry && hasValidMediaKey(cachedEntry.content)) {
      target = cachedEntry;
    } else if (directExtracted && hasValidMediaKey(directExtracted.content)) {
      target = directExtracted;
    }

    // Se identificou que era resposta a uma mídia (ou citação sem chave), mas o WhatsApp reteve a mediaKey
    if (!target) {
      if (quotedExtracted || (stanzaId && quotedMessage)) {
        throw new WarningError(
          "O WhatsApp bloqueou a chave de criptografia desta visualização única para aparelhos conectados (ou ela foi enviada antes de o bot conectar).\n\n" +
            "💡 *Motivo:* nas versões atuais do WhatsApp, mídias de visualização única enviadas por celulares atualizados chegam sem `mediaKey` no WhatsApp Web/Bots."
        );
      }

      throw new InvalidParameterError(
        `Você precisa responder a uma imagem, vídeo ou áudio para revelar! Exemplo: responda à mídia com *${PREFIX}revelar*`
      );
    }

    await sendWaitReact();

    try {
      const buffer = await downloadBufferFromContent(
        target.content,
        target.mediaType
      );

      if (!buffer || buffer.length === 0) {
        throw new Error("Buffer de mídia vazio retornado pelo servidor.");
      }

      if (target.mediaType === "image") {
        await sendImageFromBuffer(buffer, "🔓 *Imagem revelada!*");
      } else if (target.mediaType === "video") {
        await sendVideoFromBuffer(buffer, "🔓 *Vídeo revelado!*");
      } else if (target.mediaType === "audio") {
        await sendAudioFromBuffer(buffer, false, true);
      }

      await sendSuccessReact();
    } catch (error) {
      errorLog(`[Revelar] Erro ao baixar/enviar mídia: ${error.message}`);
      if (/empty media key|mediaKey/i.test(error?.message || "")) {
        throw new WarningError(
          "O WhatsApp não entregou a chave (`mediaKey`) desta visualização única para dispositivos conectados."
        );
      }
      throw new Error(
        "Não foi possível baixar a mídia (ela pode já ter expirado nos servidores do WhatsApp)."
      );
    }
  },
};
