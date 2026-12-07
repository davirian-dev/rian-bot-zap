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
import { PREFIX } from "../config.js";
import {
  iaAtivaNoGrupo,
  mensagemChamaIa,
  registrarAtividadeHumanaGrupoIa,
  registrarMensagemGrupoIa,
  responderIaGrupo,
} from "../services/groupAi.js";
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

    const jid = commonFunctions.remoteJid;
    const texto = String(rawMsg || "").trim();
    const p = commonFunctions.prefix || PREFIX;
    const isCommandPrefix = /^[!/=]/.test(texto) || texto.startsWith(p);

    if (jid?.endsWith("@g.us") && !webMessage?.key?.fromMe && iaAtivaNoGrupo(jid)) {
      registrarAtividadeHumanaGrupoIa(jid);
    }

    if (
      jid?.endsWith("@g.us") &&
      !webMessage?.key?.fromMe &&
      texto &&
      !isCommandPrefix &&
      iaAtivaNoGrupo(jid)
    ) {
      registrarMensagemGrupoIa({
        jid,
        nome: webMessage?.pushName,
        texto,
      });

      const motivoIa = mensagemChamaIa(socket, webMessage, texto);
      const replyLower = String(commonFunctions.replyText || "").toLowerCase();
      const isGameReply =
        motivoIa === "resposta" &&
        (texto.length <= 2 ||
          /\b(quiz|forca|jogo da|vez de|alternativa|responda com|escolha uma op[cç][aã]o|tabuleiro|palavra:)\b/i.test(
            replyLower
          ));

      if (motivoIa && !isGameReply) {
        responderIaGrupo({
          sock: socket,
          jid,
          msg: webMessage,
          texto,
          p,
          userLid: commonFunctions.userLid,
          replyText: commonFunctions.replyText,
        }).catch((err) => {
          console.log("Erro IA:", err?.message || err);
        });
      }
    }
  }
}
