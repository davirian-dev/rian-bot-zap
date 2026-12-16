// Middleware de mensagens e atendimento oficial Club Casalzaum

/**
 * Evento chamado quando uma mensagem
 * é recebida no grupo ou privado do WhatsApp.
 *
 * Entrada/saída de participantes é tratada em loader.js.
 *
 * @author Davi Rian & Dev Gui
 */
import fs from "node:fs";
import path from "node:path";
import { DATABASE_DIR, DEVELOPER_MODE, OWNER_LID, OWNER_LIDS } from "../config.js";
import { getAiResponse, recordMessage } from "../services/aiChatbot.js";
import { handleExitFeedbackReply } from "../services/exitFeedbackService.js";
import { handleFichaMembroPv } from "../services/fichaAutoService.js";
import {
  parseNascimento,
  formatarNascimento,
  estaPendenteAniversario,
  salvarAniversario,
} from "../services/aniversarioService.js";
import {
  ehPostJornal,
  registrarAparicoesJornal,
} from "../services/jornalAparicoes.js";
import {
  handleOnboardingReply,
  handleRemovalReasonReply,
} from "../services/memberOnboardingService.js";
import {
  registrarMensagemAntiDelete,
  verificarMensagemApagada,
} from "../services/antiDelete.js";
import { verificarFloodGrupo } from "../services/antiSpam.js";
import {
  registrarAtividadeMensagem,
  verificarRegraVisualizacaoUnica,
} from "../services/groupActivityTracker.js";
import {
  atualizarStatusLead,
  capturarLead,
  marcarVerificacaoRecebida,
  obterLeadPorTelefone,
} from "../services/leadCaptor.js";
import { isSavedContactForMessage } from "../services/savedContacts.js";
import {
  isMensagemTriagem,
  responderTriagemOficial,
} from "../services/triagemHandler.js";
import { findBlockedWord } from "../services/wordFilter.js";
import { badMacHandler } from "../utils/badMacHandler.js";
import { checkIfMemberIsMuted } from "../utils/database.js";
import { dynamicCommand } from "../utils/dynamicCommand.js";
import { isAtLeastMinutesInPast, onlyNumbers } from "../utils/index.js";
import { loadCommonFunctions } from "../utils/loadCommonFunctions.js";
import { errorLog, infoLog } from "../utils/logger.js";
import { recordMessageEnvelope } from "../utils/messageEnvelopeRegistry.js";
import { hasPaymentMessage } from "../utils/paymentMessage.js";
import { handleAfkReferences } from "./afkHandler.js";
import { customMiddleware } from "./customMiddleware.js";
import { messageHandler } from "./messageHandler.js";
import { isMenuSelectableId } from "../config/menuSelectable.js";
import {
  avancarCadastroJogador,
  ehGrupoFutGamer,
  iniciarCadastroJogador,
  obterJogadorFutGamer,
  registrarMensagemFutGamer,
  temCadastroJogadorPendente,
} from "../services/futgamer.js";
import {
  COMUNIDADES,
  detectarComunidadePorGrupos,
  ehComandoComunidade,
  intencaoComandoPv,
  interpretarEscolhaComunidade,
  marcarPerguntaPendentePv,
  mensagemBoasVindasFutGamer,
  mensagemMenuFutGamerPv,
  mensagemOrientacaoClub,
  mensagemPerguntaComunidade,
  obterContextoPv,
  salvarContextoPv,
  temPerguntaPendentePv,
} from "../services/pvRouter.js";

// Timestamp de inicialização do processo (mensagens enviadas antes disso nunca serão respondidas)
const BOT_START_TIME = Date.now();

// Cache de deduplicação de mensagens (evita processar a mesma mensagem duas vezes)
const processedMessageIds = new Set();

// Cache de IDs de mensagens enviadas pelo próprio BOT (para nunca confundir mensagem do bot com mensagem digitada por Davi/Mari)
const botSentMessageIds = new Set();

// Fila de agrupamento (debounce) por usuário para SEMPRE enviar APENAS UMA MENSAGEM
const userDebounceMap = new Map();
const PV_DEBOUNCE_MS = 6000;

/**
 * Desembrulha mensagens efêmeras e de visualização única no PV
 */
export function unwrapPrivateMessage(message) {
  let current = message;
  for (let i = 0; i < 4 && current; i++) {
    const next =
      current.ephemeralMessage?.message ||
      current.viewOnceMessage?.message ||
      current.viewOnceMessageV2?.message ||
      current.viewOnceMessageV2Extension?.message ||
      current.documentWithCaptionMessage?.message;
    if (!next) break;
    current = next;
  }
  return current;
}

/**
 * Extrai texto da mensagem citada (reply/quote) no WhatsApp para dar contexto à IA
 */
export function extractQuotedText(pvMsg) {
  const quoted = pvMsg?.extendedTextMessage?.contextInfo?.quotedMessage;
  if (!quoted) return "";
  const unwrapped = unwrapPrivateMessage(quoted);
  const text =
    unwrapped?.conversation ||
    unwrapped?.extendedTextMessage?.text ||
    unwrapped?.imageMessage?.caption ||
    unwrapped?.videoMessage?.caption ||
    unwrapped?.documentMessage?.caption ||
    "";
  return text.trim().slice(0, 220);
}
export function isShortConfirmationOnly(text) {
  if (!text) return false;
  const cleaned = text.trim().toLowerCase().replace(/[.!?,]+$/g, "").trim();
  if (!cleaned) return false;
  if (
    /^(?:ok+|okay|blz|beleza+|certo|show|combinado|tranquilo|valeu|vlw|obg|obrigad[oa]|tmj|t[aá]\s*bom|tabom|perfeito|bele|fechou|suave|sim|isso)$/.test(
      cleaned,
    )
  ) {
    return true;
  }
  // Apenas emojis comuns de confirmação / reação (sem letras ou números)
  const withoutEmojiAndSpace = cleaned.replace(
    /[\p{Extended_Pictographic}\p{Emoji_Component}\u200d\ufe0f\s]/gu,
    "",
  );
  return withoutEmojiAndSpace.length === 0 && cleaned.length <= 12;
}

// Mapa de Atendimento Humano (remoteJid -> timestamp limite de pausa), persistido em disco
// Quando Davi ou Mari respondem no PV pelo celular, o bot pausa para aquele contato por 20 minutos
const HUMAN_PAUSE_FILE = path.join(DATABASE_DIR, "human-pause.json");
const humanPauseMap = new Map();
const PAUSE_DURATION_MS = 20 * 60 * 1000;

function loadHumanPauseFromDisk() {
  try {
    if (!fs.existsSync(HUMAN_PAUSE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(HUMAN_PAUSE_FILE, "utf8") || "{}");
    const now = Date.now();
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === "number" && v > now) {
        humanPauseMap.set(k, v);
      }
    }
  } catch (_) {}
}

function saveHumanPauseToDisk() {
  try {
    const now = Date.now();
    const obj = {};
    for (const [k, v] of humanPauseMap.entries()) {
      if (v > now) obj[k] = v;
    }
    fs.writeFileSync(HUMAN_PAUSE_FILE, JSON.stringify(obj, null, 2));
  } catch (_) {}
}

function setHumanPause(jids, untilTs) {
  for (const id of jids) {
    if (id) humanPauseMap.set(id, untilTs);
  }
  saveHumanPauseToDisk();
}

function getHumanPause(jids) {
  let maxUntil = 0;
  for (const id of jids) {
    if (!id) continue;
    const v = humanPauseMap.get(id) || 0;
    if (v > maxUntil) maxUntil = v;
  }
  return maxUntil || null;
}

function clearHumanPause(jids) {
  let changed = false;
  for (const id of jids) {
    if (id && humanPauseMap.delete(id)) changed = true;
  }
  if (changed) saveHumanPauseToDisk();
}

loadHumanPauseFromDisk();

// Cooldown de alerta para moderação quando chega mídia de verificação anti-fake (evita spam se enviarem várias fotos)
const verificationAlertMap = new Map();
const VERIFICATION_ALERT_COOLDOWN_MS = 5 * 60 * 1000;

/**
 * Identifica o tipo de mídia enviada no PV para diferenciar foto/vídeo de áudio
 */
export function detectMediaType(pvMsg) {
  if (!pvMsg) return "";
  if (pvMsg.imageMessage) return "foto";
  if (pvMsg.videoMessage) return "vídeo";
  if (pvMsg.audioMessage) return "áudio";
  if (pvMsg.documentMessage) return "documento";
  return "";
}

async function resolverTelefoneContato(socket, remoteJid, webMessage = null) {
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
    } catch {
      // Fallback para o próprio LID se o mapeamento não existir
    }
    return { fone: remoteJid.replace(/@.*/, ""), isLid: true };
  }

  return { fone: String(remoteJid || "").replace(/@.*/, ""), isLid: false };
}

export function extractSharedContacts(pvMsg) {
  if (!pvMsg) return [];
  const rawList = [];
  if (pvMsg.contactMessage) {
    rawList.push(pvMsg.contactMessage);
  }
  if (Array.isArray(pvMsg.contactsArrayMessage?.contacts)) {
    rawList.push(...pvMsg.contactsArrayMessage.contacts);
  }
  return rawList
    .map((c) => {
      const displayName = String(c?.displayName || "").trim();
      const vcard = String(c?.vcard || "");
      const waidMatch = vcard.match(/waid=(\d+)/i);
      const telMatch = vcard.match(/TEL[^:]*:([^\r\n]+)/i);
      const phone = waidMatch?.[1] || (telMatch?.[1] || "").trim();
      return {
        name: displayName || "Contato sem nome",
        phone: phone || "Número não identificado",
      };
    })
    .filter((c) => c.name || c.phone);
}

async function notificarModContatoCompartilhado(socket, remoteJid, webMessage, contacts) {
  if (!OWNER_LID || !remoteJid || remoteJid === OWNER_LID || !contacts?.length) return;
  try {
    const lead = obterLeadPorTelefone(remoteJid);
    const nome = lead?.nome || webMessage?.pushName || remoteJid.split("@")[0];
    const { fone, isLid } = await resolverTelefoneContato(socket, remoteJid, webMessage);
    const contatoLabel = isLid ? `${fone} (LID)` : fone;
    const lista = contacts.map((c) => `• ${c.name} (${c.phone})`).join("\n");
    const texto =
      `📇 *Contato compartilhado no PV*\n` +
      `👤 *Enviado por:* ${nome}\n` +
      `📱 *Número:* ${contatoLabel}\n` +
      `🏷️ *Perfil:* ${lead?.perfil || "Não informado"}\n` +
      `👥 *Contato(s) recebido(s):*\n${lista}`;
    const sent = await socket.sendMessage(OWNER_LID, { text: texto });
    if (sent?.key?.id) botSentMessageIds.add(sent.key.id);
    infoLog(`[Moderação] Alerta de contato compartilhado enviado para OWNER_LID (${nome}).`);
  } catch (err) {
    errorLog(`[Moderação] Erro ao notificar contato compartilhado: ${err.message}`);
  }
}

async function notificarModHumano(socket, remoteJid, combinedText, webMessage = null) {
  if (!OWNER_LID || !remoteJid || remoteJid === OWNER_LID) return;
  try {
    const lead = obterLeadPorTelefone(remoteJid);
    const nome = lead?.nome || remoteJid.split("@")[0];
    const { fone, isLid } = await resolverTelefoneContato(socket, remoteJid, webMessage);
    const contatoLabel = isLid ? `${fone} (LID)` : fone;
    const resumo = String(combinedText || "").slice(0, 180);
    const texto =
      `🙋 *Atendimento humano necessário no PV*\n` +
      `👤 *Nome:* ${nome}\n` +
      `📱 *Contato:* ${contatoLabel}\n` +
      `💬 *Mensagem:* "${resumo}"\n` +
      `⏸️ _Bot pausado por 30 min neste contato._`;
    const sent = await socket.sendMessage(OWNER_LID, { text: texto });
    if (sent?.key?.id) botSentMessageIds.add(sent.key.id);
    infoLog(`[Moderação] Alerta de escalonamento humano enviado para OWNER_LID (${nome}).`);
  } catch (err) {
    errorLog(`[Moderação] Falha ao enviar alerta humano: ${err.message}`);
  }
}

async function notificarModVerificacao(socket, remoteJid, webMessage, mediaType = "mídia") {
  if (!OWNER_LID || !remoteJid || remoteJid === OWNER_LID) return;
  const lastAlert = verificationAlertMap.get(remoteJid) || 0;
  if (Date.now() - lastAlert < VERIFICATION_ALERT_COOLDOWN_MS) return;
  verificationAlertMap.set(remoteJid, Date.now());

  try {
    const lead = obterLeadPorTelefone(remoteJid);
    const nome = lead?.nome || webMessage?.pushName || remoteJid.split("@")[0];
    const perfil = lead?.perfil || "Em identificação";
    const fichaStatus = lead?.fichaRecebida ? "Sim ✅" : "Ainda não";
    const { fone, isLid } = await resolverTelefoneContato(socket, remoteJid, webMessage);
    const contatoLabel = isLid ? `${fone} (LID)` : fone;
    const texto =
      `🔔 *Mídia recebida no PV (${mediaType})*\n` +
      `👤 *Nome:* ${nome}\n` +
      `📱 *Contato:* ${contatoLabel}\n` +
      `🏷️ *Perfil:* ${perfil}\n` +
      `📋 *Ficha enviada:* ${fichaStatus}\n` +
      `⚡ *Aprovar rápido:* !aprovar ${fone}`;
    const sent = await socket.sendMessage(OWNER_LID, { text: texto });
    if (sent?.key?.id) botSentMessageIds.add(sent.key.id);
    infoLog(`[Moderação] Alerta de verificação (${mediaType}) enviado para OWNER_LID (${nome}).`);
  } catch (err) {
    errorLog(`[Moderação] Falha ao enviar alerta de verificação: ${err.message}`);
  }
}

export function pauseHumanChat(jid, durationMs = 30 * 60 * 1000) {
  if (!jid) return;
  humanPauseMap.set(jid, Date.now() + durationMs);
}

export async function onMessage({ socket, event, startProcess }) {
  if (!event) {
    return;
  }

  const webMessage = event;

  // 1. Deduplicação por ID de mensagem (impede duplicidade do Baileys/WhatsApp)
  // Só marca como processado se houver payload real (evita travar retry de descriptografia Signal em contatos novos)
  const msgId = webMessage?.key?.id;
  const hasRealMessagePayload = Boolean(
    webMessage?.message &&
      Object.keys(webMessage.message).some(
        (k) =>
          k !== "messageContextInfo" &&
          k !== "senderKeyDistributionMessage",
      ),
  );
  if (msgId && hasRealMessagePayload) {
    if (processedMessageIds.has(msgId)) {
      return;
    }
    processedMessageIds.add(msgId);
    if (processedMessageIds.size > 2000) {
      const first = processedMessageIds.values().next().value;
      processedMessageIds.delete(first);
    }
  }

  if (DEVELOPER_MODE) {
    infoLog(
      `\n\n⪨========== [ MENSAGEM RECEBIDA ] ==========⪩ \n\n${JSON.stringify(
        webMessage,
      )}`,
    );
  }


  // Auto-respostas ensinadas com !ensinar (grupo, texto exato)
  try {
    const rJid = webMessage?.key?.remoteJid;
    if (rJid?.endsWith("@g.us") && !webMessage?.key?.fromMe && !ehGrupoFutGamer(rJid)) {
      const txt = (webMessage?.message?.conversation || webMessage?.message?.extendedTextMessage?.text || "").trim().toLowerCase();
      if (txt && !txt.startsWith("!")) {
        const fsMod = await import("node:fs");
        const dados = JSON.parse(fsMod.readFileSync("database/auto-respostas.json", "utf-8"));
        if (dados[txt]) {
          await new Promise((r) => setTimeout(r, 1800 + Math.random() * 2000));
          await socket.sendMessage(rJid, { text: dados[txt] });
          return;
        }
      }
    }
  } catch {}


  // XP FutGamer (namespace próprio; só sala FutGamer + flag ligada, nasce desligado)
  try {
    const rJidFg = webMessage?.key?.remoteJid;
    if (rJidFg?.endsWith("@g.us") && !webMessage?.key?.fromMe && ehGrupoFutGamer(rJidFg)) {
      const resultadoFg = registrarMensagemFutGamer({
        remoteJid: rJidFg,
        participant: webMessage?.key?.participant || "",
        pushName: webMessage?.pushName || "",
      });
      if (resultadoFg?.subiuNivel) {
        await socket.sendMessage(rJidFg, {
          text: `⭐ ${resultadoFg.nome} subiu pro nível ${resultadoFg.nivel} na FutGamer! 🎮`,
        });
      }
    }
  } catch {}

  // XP leveling (1 XP/msg, máx a cada 30s, só grupo com leveling ligado)
  try {
    const rJid2 = webMessage?.key?.remoteJid;
    if (rJid2?.endsWith("@g.us") && !webMessage?.key?.fromMe && !ehGrupoFutGamer(rJid2)) {
      const fsMod2 = await import("node:fs");
      const d = JSON.parse(fsMod2.readFileSync("database/leveling.json", "utf-8"));
      if (d.enabled?.[rJid2]) {
        const uid = String(webMessage?.key?.participant || "").replace(/\D/g, "");
        if (uid) {
          const u = d.users[uid] || { xp: 0, ultimo: 0, nome: webMessage?.pushName || "Membro" };
          if (Date.now() - u.ultimo >= 30000) {
            const antes = u.xp; u.xp += 1; u.ultimo = Date.now(); u.nome = webMessage?.pushName || u.nome;
            d.users[uid] = u;
            fsMod2.writeFileSync("database/leveling.json", JSON.stringify(d, null, 2));
            let n = 1, acc = 0;
            const req = (x) => Math.round(100 * Math.pow(1.5, x - 1));
            while (antes >= acc + req(n)) { acc += req(n); n++; }
            if (u.xp >= acc + req(n)) {
              await socket.sendMessage(rJid2, { text: `⭐ ${u.nome} subiu pro nível ${n + 1}!` });
            }
          }
        }
      }
    }
  } catch {}

  try {
    // ATENDIMENTO NO PRIVADO COM IA (Mari & Davi) + SUPORTE A COMANDOS
    if (
      !webMessage?.key?.remoteJid?.endsWith("@g.us") &&
      !webMessage?.key?.remoteJid?.endsWith("@newsletter") &&
      webMessage?.key?.remoteJid !== "status@broadcast"
    ) {
      const remoteJid = webMessage.key.remoteJid;

      if (!remoteJid) {
        return;
      }

      const pvMsg = unwrapPrivateMessage(webMessage?.message);
      // Seleção da lista do !menu no PV: id validado vira o comando digitado.
      const pvInteractiveId =
        pvMsg?.buttonsResponseMessage?.selectedButtonId ||
        pvMsg?.templateButtonReplyMessage?.selectedId ||
        pvMsg?.listResponseMessage?.singleSelectReply?.selectedRowId ||
        (() => {
          try {
            const params = JSON.parse(
              pvMsg?.interactiveResponseMessage?.nativeFlowResponseMessage
                ?.paramsJson || "{}",
            );
            return params.id || params.selectedId || params.selectedRowId || null;
          } catch {
            return null;
          }
        })();
      const rawText =
        pvMsg?.conversation ||
        pvMsg?.extendedTextMessage?.text ||
        pvMsg?.imageMessage?.caption ||
        pvMsg?.videoMessage?.caption ||
        pvMsg?.documentMessage?.caption ||
        (isMenuSelectableId(pvInteractiveId) ? pvInteractiveId : "") ||
        "";
      const trimmed = rawText.trim();

      // ROTEADOR DE PV (Club x FutGamer no mesmo número): contexto salvo,
      // dono fora do roteador (comportamento atual intacto).
      const pvIds = [remoteJid, webMessage?.key?.remoteJidAlt].filter(Boolean);
      const ehDonoPv =
        webMessage?.key?.fromMe || pvIds.some((id) => OWNER_LIDS.includes(id));
      let contextoPv = ehDonoPv ? null : obterContextoPv(pvIds);
      const enviarPvRouter = async (texto) => {
        try {
          await socket.sendPresenceUpdate("composing", remoteJid);
        } catch (_) {}
        await new Promise((r) => setTimeout(r, 1800 + Math.floor(Math.random() * 2000)));
        const sent = await socket.sendMessage(remoteJid, { text: texto });
        if (sent?.key?.id) botSentMessageIds.add(sent.key.id);
        recordMessage(remoteJid, "assistant", texto);
        try {
          await socket.sendPresenceUpdate("paused", remoteJid);
        } catch (_) {}
      };

      // Dono no PV: só comandos com prefixo (!, /, =); atendimento IA segue em silêncio
      if (
        remoteJid.includes("160602467102822") &&
        !(trimmed.startsWith("!") || trimmed.startsWith("/") || trimmed.startsWith("="))
      ) {
        return;
      }
      const quotedText = extractQuotedText(pvMsg);
      const contextualText =
        trimmed && quotedText
          ? `[Respondendo à mensagem: "${quotedText}"]\n${trimmed}`
          : trimmed;
      const mediaType = detectMediaType(pvMsg);
      const hasVerificationMedia = Boolean(mediaType);

      // 0a-1. CADASTRO GUIADO FUTGAMER (!jogador no PV): só intercepta se
      // houver cadastro pendente desta pessoa nesta conversa.
      if (trimmed && !webMessage.key.fromMe && !trimmed.startsWith("!") &&
          temCadastroJogadorPendente(remoteJid, remoteJid)) {
        salvarContextoPv(pvIds, COMUNIDADES.FUTGAMER, "cadastro-jogador");
        const passo = avancarCadastroJogador(remoteJid, trimmed);
        if (passo?.resposta) {
          await socket.sendMessage(remoteJid, { text: passo.resposta });
          return;
        }
      }

      // 0a0. RESPOSTA DO ANIVERSARIO: bot perguntou apos a ficha, pessoa mandou a data
      if (trimmed && !webMessage.key.fromMe && !trimmed.startsWith("!")) {
        const senderDigits = onlyNumbers(
          webMessage.key.participant || webMessage.key.remoteJid || ""
        );
        if (senderDigits && estaPendenteAniversario(senderDigits)) {
          const nascimento = parseNascimento(trimmed);
          if (nascimento && trimmed.replace(/[\d\s\/.-]/g, "").length <= 20) {
            salvarAniversario(senderDigits, webMessage.key.remoteJid, nascimento);
            await socket.sendMessage(remoteJid, {
              text: `🎂 Aniversário salvo: *${formatarNascimento(nascimento)}* ✅\n\nNo seu dia você aparece nos aniversariantes do Jornal do Club! 🥂`,
            });
            return;
          }
        }
      }

      // 0a. FICHA NO FORMATO DO SITE/TRIAGEM: salva o perfil automaticamente
      if (trimmed && !webMessage.key.fromMe) {
        if (await handleFichaMembroPv(socket, webMessage, trimmed)) {
          if (!ehDonoPv) salvarContextoPv(pvIds, COMUNIDADES.CLUB, "ficha-membro");
          return;
        }
      }

      // 0. CAPTURA DE RESPOSTA À PESQUISA DISCRETA DE SAÍDA E TRIAGEM DE NOVOS MEMBROS
      if (
        trimmed &&
        !webMessage.key.fromMe &&
        !trimmed.startsWith("!") &&
        !trimmed.startsWith("/") &&
        !trimmed.startsWith("=")
      ) {
        if (contextoPv !== COMUNIDADES.FUTGAMER) {
          if (await handleExitFeedbackReply(socket, webMessage, trimmed)) {
            if (!ehDonoPv) salvarContextoPv(pvIds, COMUNIDADES.CLUB, "exit-feedback");
            return;
          }
          const savedForOnboarding = await isSavedContactForMessage(socket, webMessage);
          if (!savedForOnboarding && (await handleOnboardingReply(socket, webMessage, trimmed))) {
            if (!ehDonoPv) salvarContextoPv(pvIds, COMUNIDADES.CLUB, "onboarding-club");
            return;
          }
        }
      }

      // 1. COMANDOS DO TAKESHI BOT COM PREFIXO (!, /, =)
      if (
        trimmed &&
        (trimmed.startsWith("!") ||
          trimmed.startsWith("/") ||
          trimmed.startsWith("="))
      ) {
        if (
          webMessage?.key?.fromMe &&
          (trimmed === "!bot on" ||
            trimmed === "/bot on" ||
            trimmed === "=bot on" ||
            trimmed === "!ativar")
        ) {
          clearHumanPause([remoteJid, webMessage?.key?.remoteJidAlt]);
          infoLog(
            `[Atendimento Humano] Chatbot reativado manualmente para ${remoteJid}.`,
          );
          const sent = await socket.sendMessage(remoteJid, {
            text: "✅ Chatbot reativado com sucesso para este contato!",
          });
          if (sent?.key?.id) botSentMessageIds.add(sent.key.id);
          return;
        }
        if (
          webMessage?.key?.fromMe &&
          (trimmed === "!bot off" ||
            trimmed === "/bot off" ||
            trimmed === "=bot off" ||
            trimmed === "!pausar")
        ) {
          setHumanPause([remoteJid, webMessage?.key?.remoteJidAlt], Date.now() + PAUSE_DURATION_MS);
          infoLog(
            `[Atendimento Humano] Chatbot pausado manualmente para ${remoteJid} por 20 minutos.`,
          );
          const sent = await socket.sendMessage(remoteJid, {
            text: "⏸️ Chatbot pausado por 20 minutos para este contato.",
          });
          if (sent?.key?.id) botSentMessageIds.add(sent.key.id);
          return;
        }

        // !comunidade: troca de contexto a qualquer momento (só PV).
        if (!ehDonoPv && ehComandoComunidade(trimmed)) {
          const escolha = interpretarEscolhaComunidade(
            trimmed.replace(/^[!/=]\s*comunidade\b/i, ""),
          );
          if (escolha === COMUNIDADES.FUTGAMER) {
            salvarContextoPv(pvIds, COMUNIDADES.FUTGAMER, "comando-comunidade");
            await enviarPvRouter(mensagemBoasVindasFutGamer());
          } else if (escolha === COMUNIDADES.CLUB) {
            salvarContextoPv(pvIds, COMUNIDADES.CLUB, "comando-comunidade");
            await enviarPvRouter(mensagemOrientacaoClub());
          } else {
            marcarPerguntaPendentePv(pvIds);
            await enviarPvRouter(mensagemPerguntaComunidade());
          }
          return;
        }
        // Comando direto entrega a intenção e atualiza o contexto salvo.
        if (!ehDonoPv) {
          const intencao = intencaoComandoPv(trimmed);
          if (intencao) {
            salvarContextoPv(pvIds, intencao, "comando-direto");
            contextoPv = intencao;
          }
        }

        infoLog(
          `[TakeshiBot PV] Executando comando com prefixo de ${remoteJid}: "${trimmed}"`,
        );
        const commonFunctions = loadCommonFunctions({ socket, webMessage });
        if (commonFunctions) {
          await dynamicCommand(commonFunctions, startProcess);
          if (webMessage?.key?.fromMe) {
            setHumanPause([remoteJid, webMessage?.key?.remoteJidAlt], Date.now() + 10 * 60 * 1000);
            infoLog(
              `[Atendimento Humano] Comando executado por você no PV. Chatbot pausado para ${remoteJid} por 10 minutos.`,
            );
          }
          return;
        }
      }

      // 2. SE A MENSAGEM FOI ENVIADA POR VOCÊ (fromMe = true):
      if (webMessage?.key?.fromMe) {
        if (msgId && botSentMessageIds.has(msgId)) {
          return;
        }

        const rawTsFromMe = Number(
          webMessage.messageTimestamp?.toNumber?.() ??
            webMessage.messageTimestamp ??
            0,
        );
        const msgTime = rawTsFromMe ? rawTsFromMe * 1000 : Date.now();
        const isRecentFromMe = Date.now() - msgTime < PAUSE_DURATION_MS;

        if (isRecentFromMe) {
          if (userDebounceMap.has(remoteJid)) {
            const state = userDebounceMap.get(remoteJid);
            if (state.timer) clearTimeout(state.timer);
            state.messages = [];
            state.inFlight = false;
          }

          if (trimmed) {
            recordMessage(remoteJid, "assistant", trimmed);
          }

          setHumanPause(
            [remoteJid, webMessage?.key?.remoteJidAlt],
            Date.now() + PAUSE_DURATION_MS,
          );
          infoLog(
            `[Atendimento Humano] Você respondeu ${remoteJid} no celular há pouco. Chatbot pausado para este contato por 20 minutos.`,
          );
        }
        return;
      }

      // 2.5 CONTATOS SALVOS NA AGENDA: chatbot e triagem automática ficam 100% em silêncio no PV
      const savedContact = await isSavedContactForMessage(socket, webMessage);
      if (savedContact) {
        if (trimmed && isMensagemTriagem(trimmed)) {
          try {
            capturarLead(remoteJid, trimmed);
          } catch (_) {}
        }
        infoLog(
          `[Contatos Salvos] ${remoteJid} (${savedContact.name}) já está salvo na agenda. Chatbot em silêncio.`,
        );
        return;
      }

      // 0. TRIAGEM OFICIAL TEM PRIORIDADE MÁXIMA E RESPOSTA IMEDIATA:
      if (trimmed && isMensagemTriagem(trimmed)) {
        if (!ehDonoPv) salvarContextoPv(pvIds, COMUNIDADES.CLUB, "triagem-oficial");
        infoLog(
          `[WhatsApp PV] Ficha de triagem oficial recebida de ${remoteJid}! Processando imediatamente...`,
        );
        humanPauseMap.delete(remoteJid);
        recordMessage(remoteJid, "user", trimmed);
        try {
          await socket.sendPresenceUpdate("composing", remoteJid);
        } catch (_) {}

        const respostaTriagem = responderTriagemOficial(remoteJid, trimmed);
        await new Promise((r) => setTimeout(r, 1800 + Math.floor(Math.random() * 2000))); // delay humano anti-ban
        if (respostaTriagem && respostaTriagem.trim()) {
          recordMessage(remoteJid, "assistant", respostaTriagem);
          const sentMsg = await socket.sendMessage(remoteJid, {
            text: respostaTriagem,
          });
          if (sentMsg?.key?.id) {
            botSentMessageIds.add(sentMsg.key.id);
          }
          infoLog(
            `[WhatsApp PV] Resposta oficial de triagem entregue com sucesso para ${remoteJid} ✅`,
          );
        }
        try {
          await socket.sendPresenceUpdate("paused", remoteJid);
        } catch (_) {}
        return;
      }

      // 3. SE ESTE CONTATO ESPECÍFICO ESTIVER EM ATENDIMENTO HUMANO (PAUSADO):
      const pauseKeys = [remoteJid, webMessage?.key?.remoteJidAlt].filter(Boolean);
      const pauseUntil = getHumanPause(pauseKeys);
      if (pauseUntil) {
        if (Date.now() < pauseUntil) {
          if (hasVerificationMedia) {
            const leadAtual = obterLeadPorTelefone(remoteJid);
            const contaComoVerificacao =
              mediaType !== "áudio" ||
              Boolean(leadAtual?.fichaRecebida || leadAtual?.linkEnviado);
            if (contaComoVerificacao) {
              try {
                marcarVerificacaoRecebida(remoteJid);
              } catch (_) {}
            }
            recordMessage(
              remoteJid,
              "user",
              contaComoVerificacao
                ? `[Cliente enviou ${mediaType} de confirmação anti-fake]`
                : `[Cliente enviou um ${mediaType} no PV]`,
            );
            notificarModVerificacao(socket, remoteJid, webMessage, mediaType);
          }
          if (trimmed) {
            recordMessage(remoteJid, "user", contextualText);
          }
          const minutosRestantes = Math.ceil(
            (pauseUntil - Date.now()) / (60 * 1000),
          );
          infoLog(
            `[Atendimento Humano] ${remoteJid} enviou mensagem normal, mas o chatbot de IA está em silêncio (em atendimento humano por mais ${minutosRestantes} min).`,
          );
          return;
        } else {
          clearHumanPause(pauseKeys);
          infoLog(
            `[Atendimento Humano] Período de 20 minutos encerrado para ${remoteJid}. Chatbot reativado.`,
          );
        }
      }

      // 3.5 ROTEADOR DE PV: mensagem genérica sem prefixo.
      // FutGamer nunca cai na IA/triagem do Club; desconhecido recebe a
      // pergunta neutra; Club segue o fluxo de sempre, sem regressão.
      if (trimmed && !ehDonoPv && !trimmed.startsWith("!") &&
          !trimmed.startsWith("/") && !trimmed.startsWith("=")) {
        const responderEscolha = async (escolha, origem) => {
          salvarContextoPv(pvIds, escolha, origem);
          if (escolha === COMUNIDADES.FUTGAMER) {
            const jaTemJogador = Boolean(obterJogadorFutGamer(remoteJid));
            const perguntaCadastro = jaTemJogador
              ? null
              : iniciarCadastroJogador(remoteJid, remoteJid);
            await enviarPvRouter(
              mensagemBoasVindasFutGamer() +
                (perguntaCadastro
                  ? `\n\n${perguntaCadastro}`
                  : `\n\n${mensagemMenuFutGamerPv()}`),
            );
          } else {
            await enviarPvRouter(mensagemOrientacaoClub());
          }
        };

        if (temPerguntaPendentePv(pvIds)) {
          const escolha = interpretarEscolhaComunidade(trimmed);
          if (escolha) {
            await responderEscolha(escolha, "resposta-pergunta");
          } else {
            await enviarPvRouter(mensagemPerguntaComunidade());
          }
          return;
        }

        if (!contextoPv) {
          // Contexto implícito: jogador cadastrado = FutGamer;
          // lead com ficha/link do Club = Club (não pergunta pra quem já é).
          if (obterJogadorFutGamer(remoteJid)) {
            contextoPv = COMUNIDADES.FUTGAMER;
            salvarContextoPv(pvIds, contextoPv, "jogador-cadastrado");
          } else {
            const leadConhecido = obterLeadPorTelefone(remoteJid);
            if (leadConhecido?.fichaRecebida || leadConhecido?.linkEnviado) {
              contextoPv = COMUNIDADES.CLUB;
              salvarContextoPv(pvIds, contextoPv, "lead-club");
            }
          }
        }

        if (!contextoPv) {
          const escolhaDireta = interpretarEscolhaComunidade(trimmed);
          if (escolhaDireta) {
            await responderEscolha(escolhaDireta, "pedido-direto");
            return;
          }
          const porGrupos = await detectarComunidadePorGrupos(socket, pvIds);
          if (porGrupos === COMUNIDADES.FUTGAMER) {
            salvarContextoPv(pvIds, COMUNIDADES.FUTGAMER, "grupo-conhecido");
            await enviarPvRouter(mensagemMenuFutGamerPv());
            return;
          }
          if (porGrupos === COMUNIDADES.CLUB) {
            contextoPv = COMUNIDADES.CLUB;
            salvarContextoPv(pvIds, contextoPv, "grupo-conhecido");
            // cai no fluxo do Club abaixo, como sempre foi
          } else {
            marcarPerguntaPendentePv(pvIds);
            await enviarPvRouter(mensagemPerguntaComunidade());
            return;
          }
        }

        if (contextoPv === COMUNIDADES.FUTGAMER) {
          recordMessage(remoteJid, "user", contextualText);
          await enviarPvRouter(mensagemMenuFutGamerPv());
          return;
        }
      }

      // Mídia de quem é FutGamer não vira verificação do Club: silêncio.
      if (contextoPv === COMUNIDADES.FUTGAMER && hasVerificationMedia && !trimmed) {
        infoLog(`[Roteador PV] Mídia de contato FutGamer ${remoteJid} ignorada (sem fluxo Club).`);
        return;
      }

      // 4. MENSAGEM DE CONVERSA COMUM (PROCESSADA PELA IA DAVI & MARI)
      const rawTsPv = Number(
        webMessage.messageTimestamp?.toNumber?.() ??
          webMessage.messageTimestamp ??
          0,
      );
      const msgTime = rawTsPv ? rawTsPv * 1000 : Date.now();
      if (msgTime < BOT_START_TIME - 15000) {
        if (trimmed && isMensagemTriagem(trimmed)) {
          try {
            capturarLead(remoteJid, trimmed);
          } catch (_) {}
        }
        return;
      }

      const isTooOld = Date.now() - msgTime > 2 * 60 * 60 * 1000;
      if (isTooOld) {
        return;
      }

      // 5. SE A PESSOA MANDOU FOTO, VÍDEO, ÁUDIO, COMPROVANTE OU PDF (inclusive 1x):
      const msgContent = pvMsg;
      const isMediaOnly = Boolean(
        (msgContent?.imageMessage && !msgContent?.imageMessage?.caption) ||
          (msgContent?.videoMessage && !msgContent?.videoMessage?.caption) ||
          msgContent?.audioMessage ||
          (msgContent?.documentMessage && !msgContent?.documentMessage?.caption) ||
          msgContent?.stickerMessage,
      );

      if (hasVerificationMedia) {
        const leadAtual = obterLeadPorTelefone(remoteJid);
        const contaComoVerificacao =
          mediaType !== "áudio" ||
          Boolean(leadAtual?.fichaRecebida || leadAtual?.linkEnviado);
        if (contaComoVerificacao) {
          try {
            marcarVerificacaoRecebida(remoteJid);
          } catch (_) {}
        }
        recordMessage(
          remoteJid,
          "user",
          contaComoVerificacao
            ? `[Cliente enviou ${mediaType} de confirmação anti-fake]`
            : `[Cliente enviou um ${mediaType} no PV]`,
        );
        notificarModVerificacao(socket, remoteJid, webMessage, mediaType);

        // Confirmação curta única ao receber mídia de verificação (evita dúvida se chegou)
        if (isMediaOnly && contaComoVerificacao && !leadAtual?.confirmacaoMidiaEnviada) {
          const ackText = "Recebemos aqui! 😊 Já passei pra moderação conferir e liberar vocês.";
          try {
            atualizarStatusLead(remoteJid, leadAtual?.status, {
              verificacaoRecebida: true,
              confirmacaoMidiaEnviada: true,
            });
            const sentAck = await socket.sendMessage(remoteJid, { text: ackText });
            if (sentAck?.key?.id) botSentMessageIds.add(sentAck.key.id);
            recordMessage(remoteJid, "assistant", ackText);
          } catch (_) {}
        }
      }

      if (isMediaOnly) {
        infoLog(
          `[Atendimento Humano] Mídia detectada (foto/vídeo/áudio/PDF/comprovante) de ${remoteJid}. IA em silêncio para Davi & Mari atenderem.`,
        );
        return;
      }

      const sharedContacts = extractSharedContacts(msgContent);
      if (sharedContacts.length > 0 && !trimmed) {
        const resumoContatos = sharedContacts.map((c) => `${c.name} (${c.phone})`).join(", ");
        recordMessage(remoteJid, "user", `[Cliente compartilhou contato(s): ${resumoContatos}]`);
        notificarModContatoCompartilhado(socket, remoteJid, webMessage, sharedContacts);

        const ackContactText =
          "Recebi o contato aqui! 😊 Já passei pra moderação dar sequência — assim que a triagem dela for confirmada, a gente já libera o acesso de vocês nos grupos!";
        try {
          const sentAck = await socket.sendMessage(remoteJid, { text: ackContactText });
          if (sentAck?.key?.id) botSentMessageIds.add(sentAck.key.id);
          recordMessage(remoteJid, "assistant", ackContactText);
        } catch (err) {
          errorLog(`[WhatsApp PV] Erro ao confirmar contato compartilhado para ${remoteJid}: ${err.message}`);
        }
        return;
      }

      if (trimmed) {
        // Evita loop robótico em confirmações curtas ("ok", "👍", "blz") após entrega dos links da Portaria
        const knownLead = obterLeadPorTelefone(remoteJid);
        const jaRecebeuPortaria = Boolean(
          knownLead?.linkEnviado ||
            knownLead?.status?.toLowerCase().includes("liberado") ||
            knownLead?.status?.toLowerCase().includes("aprovad") ||
            knownLead?.status?.toLowerCase().includes("portaria"),
        );
        if (jaRecebeuPortaria && isShortConfirmationOnly(trimmed)) {
          recordMessage(remoteJid, "user", trimmed);
          infoLog(
            `[Chatbot IA PV] Confirmação curta ("${trimmed}") de ${remoteJid} pós-portaria ignorada para evitar loop robótico.`,
          );
          return;
        }

        infoLog(
          `[Chatbot IA PV] Mensagem recebida de ${remoteJid}: "${trimmed}"`,
        );

        try {
          capturarLead(remoteJid, trimmed);
        } catch (leadErr) {
          errorLog(`[LeadCaptor] Erro ao captar lead: ${leadErr.message}`);
        }

        try {
          await socket.sendPresenceUpdate("composing", remoteJid);
        } catch (_) {}

        if (!userDebounceMap.has(remoteJid)) {
          userDebounceMap.set(remoteJid, {
            messages: [],
            timer: null,
            inFlight: false,
            lastResponseTime: 0,
          });
        }
        const userState = userDebounceMap.get(remoteJid);
        userState.messages.push(contextualText);

        const scheduleDebounce = () => {
          if (userState.timer) {
            clearTimeout(userState.timer);
          }

          userState.timer = setTimeout(async () => {
            if (userState.inFlight) {
              scheduleDebounce();
              return;
            }

            if (!userState.messages.length) return;

            userState.inFlight = true;
            try {
              const combinedText = userState.messages.join("\n");
              userState.messages = [];

              let respostaFinal = "";

              if (isMensagemTriagem(combinedText)) {
                infoLog(
                  `[WhatsApp PV] Triagem oficial detectada de ${remoteJid}. Respondendo com Handler Especializado...`,
                );
                recordMessage(remoteJid, "user", combinedText);
                respostaFinal = responderTriagemOficial(
                  remoteJid,
                  combinedText,
                );
                if (respostaFinal && respostaFinal.trim()) {
                  recordMessage(remoteJid, "assistant", respostaFinal);
                }
              } else {
                infoLog(
                  `[WhatsApp PV] Processando resposta inteligente com IA para ${remoteJid}...`,
                );
                respostaFinal = await getAiResponse(remoteJid, combinedText);
              }

              if (respostaFinal && respostaFinal.trim()) {
                const escalateToHuman = /^\[HUMANO\]/i.test(respostaFinal.trim());
                const textoParaEnviar = respostaFinal.replace(/^\[HUMANO\]\s*/i, "").trim();

                if (escalateToHuman) {
                  setHumanPause([remoteJid, webMessage?.key?.remoteJidAlt], Date.now() + 30 * 60 * 1000);
                  notificarModHumano(socket, remoteJid, combinedText, webMessage);
                }

                if (textoParaEnviar) {
                  const sentMsg = await socket.sendMessage(remoteJid, {
                    text: textoParaEnviar,
                  });
                  if (sentMsg?.key?.id) {
                    botSentMessageIds.add(sentMsg.key.id);
                    if (botSentMessageIds.size > 2000) {
                      const first = botSentMessageIds.values().next().value;
                      botSentMessageIds.delete(first);
                    }
                  }
                  userState.lastResponseTime = Date.now();
                  infoLog(
                    `[WhatsApp PV] Mensagem única enviada com sucesso para ${remoteJid} ✅`,
                  );
                }
              }

              try {
                await socket.sendPresenceUpdate("paused", remoteJid);
              } catch (_) {}
            } catch (err) {
              errorLog(
                `[WhatsApp PV] Erro ao enviar resposta para ${remoteJid}: ${err.message}`,
              );
            } finally {
              userState.inFlight = false;
              if (userState.messages.length > 0) {
                userState.timer = setTimeout(scheduleDebounce, 4000);
              }
            }
          }, PV_DEBOUNCE_MS);
        };

        scheduleDebounce();
      }
      return;
    }

    if (!webMessage?.key?.remoteJid?.endsWith("@g.us")) {
      return;
    }

    const timestamp = Number(
      webMessage.messageTimestamp?.toNumber?.() ??
        webMessage.messageTimestamp ??
        webMessage.timestampSeconds ??
        0,
    );

    // Registra o envelope (id -> autor/estado) de TODA mensagem de grupo,
    // para corroborar marcações de pagamento e impedir forja (banir inocente).
    recordMessageEnvelope(webMessage, hasPaymentMessage(webMessage));

    // Anti-delete (log de moderação no PV do dono, ignorando mídias 1x)
    registrarMensagemAntiDelete(webMessage);
    await verificarMensagemApagada(socket, webMessage);

    // Anti-spam / anti-flood por grupo
    await verificarFloodGrupo(socket, webMessage);

    // 1. Rastreia atividade de envio para classificar Ativo vs Observador
    registrarAtividadeMensagem(webMessage);

    // 2. Fiscaliza regra de nudes/mídias em grupos: obrigatoriedade de visualização única no Zap e incentivo ao Telegram
    await verificarRegraVisualizacaoUnica(socket, webMessage);

    // 2.5 Captura resposta de motivo de remoção no grupo de ADMs (inclusive quando fromMe=true)
    const groupJid = webMessage?.key?.remoteJid;
    const groupText =
      webMessage?.message?.conversation ||
      webMessage?.message?.extendedTextMessage?.text ||
      webMessage?.message?.imageMessage?.caption ||
      webMessage?.message?.videoMessage?.caption ||
      "";
    if (groupJid && groupText && !(msgId && botSentMessageIds.has(msgId))) {
      await handleRemovalReasonReply(socket, webMessage, groupText);
    }

    // 2.55 Jornal do Club: conta aparições dos membros citados na edição
    // (só posts da moderação: número oficial ou Davi)
    if (groupJid && groupText && !ehGrupoFutGamer(groupJid) && ehPostJornal(groupText)) {
      const autorDigits = String(webMessage?.key?.participant || "").replace(/\D/g, "");
      if (webMessage?.key?.fromMe || autorDigits.includes("160602467102822")) {
        try {
          const mentions =
            webMessage?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
          registrarAparicoesJornal({ texto: groupText, mentions, msgId });
        } catch (_) {}
      }
    }

    // 2.6 Filtro de palavras proibidas por grupo (apaga automaticamente)
    if (groupJid && !webMessage?.key?.fromMe && webMessage?.message) {
      if (groupText && !/^[!/=]filtro\b/i.test(groupText.trim())) {
        const blocked = findBlockedWord(groupJid, groupText);
        if (blocked) {
          try {
            await socket.sendMessage(groupJid, { delete: webMessage.key });
            infoLog(
              `[FiltroPalavras] Mensagem apagada em ${groupJid} (termo bloqueado).`,
            );
          } catch (_) {}
          return;
        }
      }
    }

    if (webMessage?.message) {
      await messageHandler(socket, webMessage);
    }

    if (isAtLeastMinutesInPast(timestamp)) {
      return;
    }

    if (
      checkIfMemberIsMuted(
        webMessage?.key?.remoteJid,
        webMessage?.key?.participant?.replace(/:[0-9][0-9]|:[0-9]/g, ""),
      )
    ) {
      try {
        const { id, remoteJid, participant } = webMessage.key;

        const deleteKey = {
          remoteJid,
          fromMe: false,
          id,
          participant,
        };

        await socket.sendMessage(remoteJid, { delete: deleteKey });
      } catch (error) {
        errorLog(
          `Erro ao deletar mensagem de membro silenciado, provavelmente eu não sou administrador do grupo! ${error.message}`,
        );
      }

      return;
    }

    // Cadastro guiado FutGamer em sala FutGamer: só intercepta resposta de
    // quem começou o !jogador nesta sala (expira em 15 min, "cancelar" sai).
    if (
      groupJid && groupText && !webMessage?.key?.fromMe &&
      !/^[!/=]/.test(groupText.trim()) && ehGrupoFutGamer(groupJid) &&
      temCadastroJogadorPendente(webMessage?.key?.participant || "", groupJid)
    ) {
      const passo = avancarCadastroJogador(webMessage?.key?.participant || "", groupText.trim());
      if (passo?.resposta) {
        await socket.sendMessage(groupJid, { text: passo.resposta });
        return;
      }
    }

    const commonFunctions = loadCommonFunctions({ socket, webMessage });

    if (!commonFunctions) {
      return;
    }

    await customMiddleware({
      socket,
      webMessage,
      type: "message",
      commonFunctions,
    });

    await handleAfkReferences({ webMessage, commonFunctions });

    await dynamicCommand(commonFunctions, startProcess);
  } catch (error) {
    if (badMacHandler.handleError(error, "message-processing")) {
      return;
    }

    if (badMacHandler.isSessionError(error)) {
      errorLog(`Erro de sessão ao processar mensagem: ${error.message}`);
      return;
    }

    errorLog(
      `Erro ao processar mensagem: ${error.message} | Stack: ${error.stack}`,
    );
  }
}
