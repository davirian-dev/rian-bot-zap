/**
 * Middleware customizado para adicionar lógica personalizada
 * sem modificar os arquivos principais do bot.
 *
 * Este middleware é chamado em dois momentos:
 * 1. Antes de processar qualquer mensagem (type: "message")
 * 2. Antes de processar eventos de participantes add/remove (type: "participant")
 *
 * @param {CustomMiddlewareProps} params - Parâmetros do middleware
 *
 * Para exemplos de uso, consulte:
 * - README.md (seção "Custom Middleware")
 *
 * @author Dev Gui
 */
import { recordGroupMessageForNewspaper } from "../services/nightlyNewspaper.js";

export async function customMiddleware({
  socket,
  webMessage,
  type,
  commonFunctions,
  action,
  data,
}) {
  if (type === "message" && commonFunctions?.isGroup) {
    const rawMsg =
      webMessage?.message?.conversation ||
      webMessage?.message?.extendedTextMessage?.text ||
      webMessage?.message?.imageMessage?.caption ||
      webMessage?.message?.videoMessage?.caption ||
      commonFunctions.fullMessage;
    recordGroupMessageForNewspaper(
      commonFunctions.remoteJid,
      webMessage?.pushName,
      rawMsg
    );
  }
}
