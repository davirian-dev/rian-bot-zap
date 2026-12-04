import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIX } from "../../../config.js";
import { isGroup, onlyNumbers } from "../../../utils/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WELCOME_DB = path.resolve(__dirname, "../../../../database/welcome-groups.json");

function getDefaultGroupJid() {
  try {
    if (fs.existsSync(WELCOME_DB)) {
      const list = JSON.parse(fs.readFileSync(WELCOME_DB, "utf-8") || "[]");
      if (Array.isArray(list) && list.length > 0) {
        return list[0];
      }
    }
  } catch (_) {}
  return null;
}

export default {
  name: "correio",
  description:
    "Correio Elegante Anônimo: envie um recado/flerte anônimo no grupo ou pelo PV do bot",
  commands: ["correio", "correioelegante", "flerteanonimo"],
  usage: `No grupo: ${PREFIX}correio @usuario sua mensagem
No PV: ${PREFIX}correio numero_ou_nome | sua mensagem`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    fullArgs,
    mentions,
    isReply,
    replyJid,
    remoteJid,
    socket,
    webMessage,
    sendErrorReply,
    sendSuccessReply,
    sendText,
  }) => {
    const raw = (fullArgs || "").trim();
    if (!raw) {
      return await sendErrorReply(
        `💌 *Correio Elegante Anônimo*\n\n` +
        `• No grupo: *${PREFIX}correio @usuario sua mensagem* (eu apago sua msg na hora)\n` +
        `• No PV: *${PREFIX}correio Nome ou @numero | sua mensagem*`
      );
    }

    if (isGroup(remoteJid)) {
      const targetJid = mentions?.[0] || (isReply && replyJid ? replyJid : null);
      if (!targetJid) {
        return await sendErrorReply(
          `Marque ou responda quem vai receber o correio.\nEx: *${PREFIX}correio @usuario te achei muito gato(a)!*`
        );
      }

      const targetNum = targetJid.split("@")[0];
      const msgTexto = raw
        .replace(new RegExp(`@${targetNum}\\b`, "g"), "")
        .trim();

      if (!msgTexto) {
        return await sendErrorReply("Escreva a mensagem do correio após marcar a pessoa!");
      }

      // Apaga a mensagem original no grupo para preservar o anonimato
      try {
        await socket.sendMessage(remoteJid, { delete: webMessage.key });
      } catch (_) {}

      return await sendText(
        `💌 *CORREIO ELEGANTE ANÔNIMO* 🔥\n\n` +
        `🎯 *Para:* @${targetNum}\n\n` +
        `💬 *Recado secreto:*\n_"${msgTexto}"_\n\n` +
        `🕵️ _Remetente oculto... quem será que mandou?_ 👀✨`,
        [targetJid]
      );
    }

    // Enviado no privado (PV) do bot -> publica no grupo principal
    const targetGroup = getDefaultGroupJid();
    if (!targetGroup) {
      return await sendErrorReply(
        "Nenhum grupo padrão encontrado para publicar. Envie o comando direto no grupo (eu apago sua mensagem na hora)."
      );
    }

    let destinoTexto = "";
    let recado = "";
    let mentionJids = [];

    if (raw.includes("|")) {
      const [dest, ...rest] = raw.split("|");
      destinoTexto = dest.trim();
      recado = rest.join("|").trim();
    } else {
      destinoTexto = args[0] || "";
      recado = args.slice(1).join(" ").trim();
    }

    if (!destinoTexto || !recado) {
      return await sendErrorReply(
        `No PV, use:\n*${PREFIX}correio Nome ou número | sua mensagem*`
      );
    }

    const digits = onlyNumbers(destinoTexto);
    if (digits.length >= 10) {
      const jid = `${digits}@s.whatsapp.net`;
      destinoTexto = `@${digits}`;
      mentionJids = [jid];
    }

    await socket.sendMessage(targetGroup, {
      text:
        `💌 *CORREIO ELEGANTE ANÔNIMO* 🔥\n\n` +
        `🎯 *Para:* ${destinoTexto}\n\n` +
        `💬 *Recado secreto:*\n_"${recado}"_\n\n` +
        `🕵️ _Enviado no sigilo pelo PV do bot... quem será?_ 👀✨`,
      mentions: mentionJids,
    });

    await sendSuccessReply(
      "💌 Seu Correio Elegante foi entregue anonimamente no grupo! 🤫🔥"
    );
  },
};
