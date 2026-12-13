import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const VERIF_DB = path.resolve(__dirname, "../../../database/verificacoes.json");

function loadVerificacoes() {
  try {
    if (fs.existsSync(VERIF_DB)) {
      return JSON.parse(fs.readFileSync(VERIF_DB, "utf-8") || "{}");
    }
  } catch (_) {}
  return {};
}

function saveVerificacoes(data) {
  fs.mkdirSync(path.dirname(VERIF_DB), { recursive: true });
  fs.writeFileSync(VERIF_DB, JSON.stringify(data, null, 2), "utf-8");
}

export default {
  name: "verificar",
  description:
    "Envia no PV do membro o passo a passo de validação +18 ou marca como verificado",
  commands: ["verificar", "verificacao"],
  usage: `${PREFIX}verificar @membro
${PREFIX}verificar aprovar @membro`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    mentions,
    isReply,
    replyJid,
    socket,
    sendErrorReply,
    sendSuccessReply,
    sendText,
  }) => {
    const isApprove = /^(aprovar|ok|confirmar)$/i.test(args[0] || "");
    const targetJid =
      mentions?.[0] ||
      (isReply && replyJid ? replyJid : null) ||
      (args[isApprove ? 1 : 0] ? `${onlyNumbers(args[isApprove ? 1 : 0])}@s.whatsapp.net` : null);

    if (!targetJid) {
      return await sendErrorReply(
        `Marque ou responda o membro.\nExemplos:\n• *${PREFIX}verificar @membro*\n• *${PREFIX}verificar aprovar @membro*`
      );
    }

    const digits = onlyNumbers(targetJid);
    const db = loadVerificacoes();

    if (isApprove) {
      db[digits] = {
        jid: targetJid,
        status: "verificado",
        verifiedAt: new Date().toISOString(),
      };
      saveVerificacoes(db);
      try {
        const perfisPath = path.resolve(__dirname, "../../../database/perfis-criadores.json");
        const perfis = JSON.parse(fs.readFileSync(perfisPath, "utf-8") || "{}");
        for (const [k, f] of Object.entries(perfis)) {
          if (k === digits || onlyNumbers(f?.jid || "") === digits || (f?.telefonesAlt || []).some((t) => onlyNumbers(t) === digits)) f.verificado = true;
        }
        fs.writeFileSync(perfisPath, JSON.stringify(perfis, null, 2), "utf-8");
      } catch (_) {}

      return await sendText(
        `✅ *VERIFICAÇÃO CONCLUÍDA!*\n\n@${targetJid.split("@")[0]} agora está *VERIFICADO(A) (+18)* no Club Casalzaum! 🔥🥂`,
        [targetJid]
      );
    }

    db[digits] = {
      jid: targetJid,
      status: "pendente",
      requestedAt: new Date().toISOString(),
    };
    saveVerificacoes(db);

    const instrucoesPv =
      `🔐 *VERIFICAÇÃO DE IDENTIDADE & MAIORIDADE (+18) — CLUB CASALZAUM*\n\n` +
      `Para garantir um ambiente seguro, real e exclusivo para maiores de 18 anos, siga os passos abaixo:\n\n` +
      `1️⃣ Envie uma *foto rápida (pode ser visualização única 1x)* segurando um papel escrito *"Club Casalzaum"* + a data de hoje;\n` +
      `2️⃣ *OU* envie o link do seu perfil verificado (Privacy, OnlyFans, X/Twitter ou Instagram ativo);\n` +
      `3️⃣ Envie diretamente para um dos administradores (Davi ou Mari).\n\n` +
      `⚠️ _A foto é só para conferência da moderação, é apagada depois e nunca é compartilhada. Não guardamos seu rosto._`;

    try {
      await socket.sendMessage(targetJid, { text: instrucoesPv });
      await sendSuccessReply(
        `📩 Passo a passo de verificação enviado no PV de @${targetJid.split("@")[0]}! Assim que validar, use *${PREFIX}verificar aprovar @membro*.`
      );
    } catch (_) {
      await sendText(
        `⚠️ Não consegui chamar @${targetJid.split("@")[0]} no PV.\n\n${instrucoesPv}`,
        [targetJid]
      );
    }
  },
};
