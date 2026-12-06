// Middleware de mensagens e atendimento oficial Club Casalzaum

/**
 * Evento chamado quando uma mensagem
 * é recebida no grupo ou privado do WhatsApp.
 *
 * Entrada/saída de participantes é tratada em loader.js.
 *
 * @author Davi Rian & Dev Gui
 */
import { DEVELOPER_MODE } from "../config.js";
import { getAiResponse, recordMessage } from "../services/aiChatbot.js";
import {
  registrarMensagemAntiDelete,
  verificarMensagemApagada,
} from "../services/antiDelete.js";
import { verificarFloodGrupo } from "../services/antiSpam.js";
import {
  registrarAtividadeMensagem,
  verificarRegraVisualizacaoUnica,
} from "../services/groupActivityTracker.js";
import { capturarLead } from "../services/leadCaptor.js";
import { isSavedContactForMessage } from "../services/savedContacts.js";
import {
  isMensagemTriagem,
  responderTriagemOficial,
} from "../services/triagemHandler.js";
import { findBlockedWord } from "../services/wordFilter.js";
import { badMacHandler } from "../utils/badMacHandler.js";
import { checkIfMemberIsMuted } from "../utils/database.js";
import { dynamicCommand } from "../utils/dynamicCommand.js";
import { isAtLeastMinutesInPast } from "../utils/index.js";
import { loadCommonFunctions } from "../utils/loadCommonFunctions.js";
import { errorLog, infoLog } from "../utils/logger.js";
import { recordMessageEnvelope } from "../utils/messageEnvelopeRegistry.js";
import { hasPaymentMessage } from "../utils/paymentMessage.js";
import { handleAfkReferences } from "./afkHandler.js";
import { customMiddleware } from "./customMiddleware.js";
import { messageHandler } from "./messageHandler.js";

// Timestamp de inicialização do processo (mensagens enviadas antes disso nunca serão respondidas)
const BOT_START_TIME = Date.now();

// Cache de deduplicação de mensagens (evita processar a mesma mensagem duas vezes)
const processedMessageIds = new Set();

// Cache de IDs de mensagens enviadas pelo próprio BOT (para nunca confundir mensagem do bot com mensagem digitada por Davi/Mari)
const botSentMessageIds = new Set();

// Fila de agrupamento (debounce) por usuário para SEMPRE enviar APENAS UMA MENSAGEM
const userDebounceMap = new Map();

// Mapa de Atendimento Humano (remoteJid -> timestamp limite de pausa)
// Quando Davi ou Mari respondem no PV pelo celular, o bot pausa para aquele contato por 5 minutos
const humanPauseMap = new Map();
const PAUSE_DURATION_MS = 5 * 60 * 1000;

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
  const msgId = webMessage?.key?.id;
  if (msgId) {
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

  try {
    // ATENDIMENTO NO PRIVADO COM IA (Mari & Davi) + SUPORTE A COMANDOS
    if (
      !webMessage?.key?.remoteJid?.endsWith("@g.us") &&
      webMessage?.key?.remoteJid !== "status@broadcast"
    ) {
      const remoteJid = webMessage.key.remoteJid;

      if (!remoteJid || remoteJid.includes("160602467102822")) {
        return;
      }

      const pvMsg =
        webMessage?.message?.ephemeralMessage?.message || webMessage?.message;
      const rawText =
        pvMsg?.conversation ||
        pvMsg?.extendedTextMessage?.text ||
        pvMsg?.imageMessage?.caption ||
        pvMsg?.videoMessage?.caption ||
        "";
      const trimmed = rawText.trim();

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
          humanPauseMap.delete(remoteJid);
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
          humanPauseMap.set(remoteJid, Date.now() + PAUSE_DURATION_MS);
          infoLog(
            `[Atendimento Humano] Chatbot pausado manualmente para ${remoteJid} por 5 minutos.`,
          );
          const sent = await socket.sendMessage(remoteJid, {
            text: "⏸️ Chatbot pausado por 5 minutos para este contato.",
          });
          if (sent?.key?.id) botSentMessageIds.add(sent.key.id);
          return;
        }

        infoLog(
          `[TakeshiBot PV] Executando comando com prefixo de ${remoteJid}: "${trimmed}"`,
        );
        const commonFunctions = loadCommonFunctions({ socket, webMessage });
        if (commonFunctions) {
          await dynamicCommand(commonFunctions, startProcess);
          if (webMessage?.key?.fromMe) {
            humanPauseMap.set(remoteJid, Date.now() + 10 * 60 * 1000);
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

        const msgTime = webMessage.messageTimestamp
          ? Number(webMessage.messageTimestamp) * 1000
          : Date.now();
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

          humanPauseMap.set(remoteJid, Date.now() + PAUSE_DURATION_MS);
          infoLog(
            `[Atendimento Humano] Você respondeu ${remoteJid} no celular há pouco. Chatbot pausado para este contato por 5 minutos.`,
          );
        }
        return;
      }

      // 2.5 CONTATOS SALVOS NA AGENDA: chatbot e triagem automática ficam 100% em silêncio no PV
      const savedContact = await isSavedContactForMessage(socket, webMessage);
      if (savedContact) {
        infoLog(
          `[Contatos Salvos] ${remoteJid} (${savedContact.name}) já está salvo na agenda. Chatbot em silêncio.`,
        );
        return;
      }

      // 0. TRIAGEM OFICIAL TEM PRIORIDADE MÁXIMA E RESPOSTA IMEDIATA:
      if (trimmed && isMensagemTriagem(trimmed)) {
        infoLog(
          `[WhatsApp PV] Ficha de triagem oficial recebida de ${remoteJid}! Processando imediatamente...`,
        );
        humanPauseMap.delete(remoteJid);
        try {
          capturarLead(remoteJid, trimmed);
        } catch (_) {}
        try {
          await socket.sendPresenceUpdate("composing", remoteJid);
        } catch (_) {}

        const respostaTriagem = responderTriagemOficial(remoteJid, trimmed);
        if (respostaTriagem && respostaTriagem.trim()) {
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
      const pauseUntil = humanPauseMap.get(remoteJid);
      if (pauseUntil) {
        if (Date.now() < pauseUntil) {
          const minutosRestantes = Math.ceil(
            (pauseUntil - Date.now()) / (60 * 1000),
          );
          infoLog(
            `[Atendimento Humano] ${remoteJid} enviou mensagem normal, mas o chatbot de IA está em silêncio (em atendimento humano por mais ${minutosRestantes} min).`,
          );
          return;
        } else {
          humanPauseMap.delete(remoteJid);
          infoLog(
            `[Atendimento Humano] Período de 5 minutos encerrado para ${remoteJid}. Chatbot reativado.`,
          );
        }
      }

      // 4. MENSAGEM DE CONVERSA COMUM (PROCESSADA PELA IA DAVI & MARI)
      const msgTime = webMessage.messageTimestamp
        ? Number(webMessage.messageTimestamp) * 1000
        : Date.now();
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

      // 5. SE A PESSOA MANDOU FOTO, ÁUDIO, COMPROVANTE OU PDF:
      const msgContent = pvMsg;
      const isMediaOnly = Boolean(
        (msgContent?.imageMessage && !msgContent?.imageMessage?.caption) ||
          msgContent?.audioMessage ||
          msgContent?.documentMessage ||
          msgContent?.documentWithCaptionMessage ||
          msgContent?.stickerMessage,
      );

      if (isMediaOnly) {
        infoLog(
          `[Atendimento Humano] Mídia detectada (foto/áudio/PDF/comprovante) de ${remoteJid}. IA em silêncio para Davi & Mari atenderem.`,
        );
        recordMessage(
          remoteJid,
          "user",
          "[Cliente enviou foto/áudio de confirmação anti-fake]",
        );
        return;
      }

      if (trimmed) {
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
        userState.messages.push(trimmed);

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
                respostaFinal = responderTriagemOficial(
                  remoteJid,
                  combinedText,
                );
              } else {
                infoLog(
                  `[WhatsApp PV] Processando resposta inteligente com IA para ${remoteJid}...`,
                );
                respostaFinal = await getAiResponse(remoteJid, combinedText);
              }

              if (respostaFinal && respostaFinal.trim()) {
                const sentMsg = await socket.sendMessage(remoteJid, {
                  text: respostaFinal,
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
                userState.timer = setTimeout(scheduleDebounce, 3000);
              }
            }
          }, 2500);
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

    // 2.5 Filtro de palavras proibidas por grupo (apaga automaticamente)
    const groupJid = webMessage?.key?.remoteJid;
    if (groupJid && !webMessage?.key?.fromMe && webMessage?.message) {
      const groupText =
        webMessage.message?.conversation ||
        webMessage.message?.extendedTextMessage?.text ||
        webMessage.message?.imageMessage?.caption ||
        webMessage.message?.videoMessage?.caption ||
        "";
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
