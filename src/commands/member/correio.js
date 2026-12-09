/**
 * Comando: !correio
 * Correio Elegante Anônimo para grupos:
 * - No grupo (ADM): !correio ativar | !correio desativar
 * - No PV (membro): !correio Destinatário | Mensagem
 * Posta anonimamente no grupo configurado e envia log secreto para OWNER_LID.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OWNER_LID, PREFIX } from "../../config.js";
import { obterLeadPorTelefone } from "../../services/leadCaptor.js";
import { onlyNumbers } from "../../utils/index.js";
import { errorLog, infoLog } from "../../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.resolve(__dirname, "../../../database/correio-elegante.json");

const COOLDOWN_MS = 30 * 60 * 1000; // 30 minutos por pessoa
const MAX_MSG_LEN = 280;

const BLOCKED_OFFENSIVE_REGEX =
  /\b(desgracado|desgracada|filho da puta|fdp|vagabunda|arrombado|arrombada|corno manso|lixo humano|nojento|nojenta|escroto|escrota|idiota|imbecil|retardado|retardada|vai se foder|vsf|vai tomar no cu|vtnc|morte|suicidio)\b/i;

function loadState() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
      return {
        targetGroupJid: parsed.targetGroupJid || "",
        targetGroupName: parsed.targetGroupName || "",
        enabled: parsed.enabled !== false,
        cooldowns: parsed.cooldowns && typeof parsed.cooldowns === "object" ? parsed.cooldowns : {},
      };
    }
  } catch (_) {}
  return {
    targetGroupJid: "",
    targetGroupName: "",
    enabled: true,
    cooldowns: {},
  };
}

function saveState(state) {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), "utf-8");
  } catch (err) {
    errorLog(`[Correio] Falha ao salvar estado: ${err.message}`);
  }
}

function normalizeText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

async function resolveSenderPhone(socket, remoteJid, webMessage) {
  const altJid = webMessage?.key?.remoteJidAlt;
  if (typeof altJid === "string" && altJid.endsWith("@s.whatsapp.net")) {
    return { fone: altJid.replace(/@.*/, ""), isLid: false };
  }
  if (typeof remoteJid === "string" && remoteJid.endsWith("@lid")) {
    try {
      const pnJid = await socket?.signalRepository?.lidMapping?.getPNForLID?.(remoteJid);
      if (typeof pnJid === "string" && pnJid.includes("@")) {
        return { fone: pnJid.replace(/@.*/, ""), isLid: false };
      }
    } catch (_) {}
    return { fone: remoteJid.replace(/@.*/, ""), isLid: true };
  }
  return { fone: String(remoteJid || "").replace(/@.*/, ""), isLid: false };
}

async function isGroupAdminOrOwner(socket, groupJid, userLid) {
  if (OWNER_LID && onlyNumbers(userLid) === onlyNumbers(OWNER_LID)) return true;
  try {
    const meta = await socket.groupMetadata(groupJid);
    const userDigits = onlyNumbers(userLid);
    return (meta?.participants || []).some((p) => {
      if (!p.admin) return false;
      return (
        onlyNumbers(p.id) === userDigits ||
        onlyNumbers(p.lid) === userDigits ||
        onlyNumbers(p.phoneNumber) === userDigits
      );
    });
  } catch (_) {
    return false;
  }
}

export default {
  name: "correio",
  description: "Envia um Correio Elegante anônimo no grupo (use no PV do bot)",
  commands: ["correio", "correioelegante"],
  usage: `${PREFIX}correio Destinatário | Sua mensagem anônima`,

  handle: async ({
    socket,
    remoteJid,
    fullArgs,
    args,
    userLid,
    webMessage,
    sendReply,
    sendErrorReply,
    sendSuccessReply,
  }) => {
    try {
      const isGroup = Boolean(remoteJid?.endsWith("@g.us"));
      const subCmd = (args?.[0] || "").toLowerCase();
      const state = loadState();

      // Uso dentro de grupo
      if (isGroup) {
        if (subCmd === "ativar" || subCmd === "desativar") {
          const allowed = await isGroupAdminOrOwner(socket, remoteJid, userLid);
          if (!allowed) {
            await sendErrorReply("Apenas administradores podem configurar o Correio Elegante.");
            return;
          }

          if (subCmd === "desativar") {
            state.enabled = false;
            saveState(state);
            await sendSuccessReply("💌 Correio Elegante desativado temporariamente.");
            return;
          }

          let groupName = "";
          try {
            const meta = await socket.groupMetadata(remoteJid);
            groupName = meta?.subject || "";
          } catch (_) {}

          state.targetGroupJid = remoteJid;
          state.targetGroupName = groupName || remoteJid;
          state.enabled = true;
          saveState(state);

          await sendSuccessReply(
            `💌 *Correio Elegante ativado neste grupo!*\n` +
              `Agora os membros podem me chamar no PV e mandar:\n` +
              `${PREFIX}correio Nome da pessoa | Mensagem anônima`
          );
          return;
        }

        // Se algum membro tentar mandar o recado direto no grupo, orienta a ir no PV
        await sendReply(
          `💌 *Correio Elegante Anônimo*\n` +
            `Para manter seu segredo, me manda no *PV*:\n` +
            `${PREFIX}correio Nome da pessoa | Sua mensagem\n\n` +
            `_Exemplo: ${PREFIX}correio Casal João e Maria | Vocês arrasam muito 🔥_`
        );
        return;
      }

      // Uso no PV
      if (!state.targetGroupJid || !state.enabled) {
        await sendErrorReply(
          "O Correio Elegante não está ativo no momento. Peça a um ADM para ativar no grupo com !correio ativar."
        );
        return;
      }

      const raw = String(fullArgs || "").trim();
      const sepIndex = raw.indexOf("|");
      if (sepIndex === -1) {
        await sendReply(
          `💌 *Como enviar um Correio Elegante Anônimo:*\n\n` +
            `Envie aqui no PV:\n` +
            `*${PREFIX}correio Destinatário | Sua mensagem*\n\n` +
            `_Exemplo:_\n` +
            `${PREFIX}correio Ana | Adoro sua energia no grupo 🔥`
        );
        return;
      }

      const destinatario = raw.slice(0, sepIndex).trim();
      const mensagem = raw.slice(sepIndex + 1).trim();

      if (destinatario.length < 2 || destinatario.length > 60) {
        await sendErrorReply("Informe um destinatário válido antes do | (entre 2 e 60 caracteres).");
        return;
      }

      if (mensagem.length < 3) {
        await sendErrorReply("Escreva uma mensagem um pouco maior depois do |.");
        return;
      }

      if (mensagem.length > MAX_MSG_LEN) {
        await sendErrorReply(`A mensagem pode ter no máximo ${MAX_MSG_LEN} caracteres.`);
        return;
      }

      if (
        BLOCKED_OFFENSIVE_REGEX.test(normalizeText(mensagem)) ||
        BLOCKED_OFFENSIVE_REGEX.test(normalizeText(destinatario))
      ) {
        await sendErrorReply(
          "Seu recado contém palavras ofensivas e foi bloqueado. O Correio Elegante é só para flerte, elogios e zoeira leve!"
        );
        return;
      }

      const sender = await resolveSenderPhone(socket, remoteJid, webMessage);
      const senderKey = onlyNumbers(sender.fone) || remoteJid;
      const isOwner = Boolean(OWNER_LID && onlyNumbers(sender.fone) === onlyNumbers(OWNER_LID));

      const now = Date.now();
      const lastSent = Number(state.cooldowns[senderKey] || 0);
      if (!isOwner && now - lastSent < COOLDOWN_MS) {
        const minsLeft = Math.ceil((COOLDOWN_MS - (now - lastSent)) / 60_000);
        await sendErrorReply(
          `⏳ Aguarde mais *${minsLeft} minuto(s)* para enviar outro Correio Elegante.`
        );
        return;
      }

      const cardGrupo =
        `💌 *CORREIO ELEGANTE ANÔNIMO* 💌\n\n` +
        `🎯 *Para:* ${destinatario}\n` +
        `💬 *Recado:* ${mensagem}\n\n` +
        `_Quer mandar um recado anônimo também? Me chama no PV com *${PREFIX}correio*_ 😉`;

      await socket.sendMessage(state.targetGroupJid, { text: cardGrupo });

      state.cooldowns[senderKey] = now;
      saveState(state);

      await sendSuccessReply(
        `💌 Seu Correio Elegante para *${destinatario}* foi entregue anonimamente no grupo!`
      );

      // Log secreto apenas para OWNER_LID
      if (OWNER_LID && !isOwner) {
        const lead = obterLeadPorTelefone(remoteJid) || obterLeadPorTelefone(sender.fone);
        const remetenteNome = lead?.nome || webMessage?.pushName || "Não identificado";
        const contatoLabel = sender.isLid ? `${sender.fone} (LID)` : sender.fone;

        const logDono =
          `🕵️ *Log Secreto — Correio Elegante*\n` +
          `👥 *Grupo:* ${state.targetGroupName || state.targetGroupJid}\n` +
          `👤 *Enviado por:* ${remetenteNome}\n` +
          `📱 *Contato:* ${contatoLabel}\n` +
          `🎯 *Para:* ${destinatario}\n` +
          `💬 *Recado:* ${mensagem}`;
        await socket.sendMessage(OWNER_LID, { text: logDono });
      }

      infoLog(`[Correio] Recado anônimo entregue em ${state.targetGroupJid} para "${destinatario}".`);
    } catch (err) {
      errorLog(`[Correio] Erro: ${err.message}`);
      await sendErrorReply(`Erro ao enviar Correio Elegante: ${err.message}`);
    }
  },
};
