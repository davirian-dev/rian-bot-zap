/**
 * Este script é responsável
 * por carregar os eventos
 * que serão escutados pelo
 * socket da Baileys.
 *
 * @author Dev Gui
 */
import { customMiddleware } from "./middlewares/customMiddleware.js";
import { onCall } from "./middlewares/onCall.js";
import { onGroupParticipantsUpdate } from "./middlewares/onGroupParticipantsUpdate.js";
import { onMessage } from "./middlewares/onMessage.js";
import { badMacHandler } from "./utils/badMacHandler.js";
import { errorLog, infoLog } from "./utils/logger.js";
import { registrarEventoParticipante, iniciarRastreamentoGrupos } from "./services/groupMembersSaver.js";
import { iniciarFollowUpLeads } from "./services/followUpService.js";
import { iniciarPesquisaSaida } from "./services/exitFeedbackService.js";
import { iniciarConvitePerfil } from "./services/profileInviteService.js";
import { iniciarMelhoriasClub } from "./services/melhoriasClub.js";
import { iniciarPromoGamerFutebol } from "./services/promoGamerFutebol.js";
import { iniciarFutGamerSync, iniciarJornalFutGamer } from "./services/futgamer.js";
import { iniciarFutebolEngajamento } from "./services/futebolEngajamento.js";
import { iniciarWishlistMonitor } from "./services/wishlistMonitor.js";
import { iniciarDinheiro } from "./services/dinheiroService.js";
import { upsertSavedContacts, getSavedContactsCount } from "./services/savedContacts.js";
import { rememberAudioSticker } from "./utils/audioSticker.js";
import { resolveStealthRetry } from "./utils/stealthRetry.js";
import { rememberViewOnceMessage } from "./utils/viewOnceCache.js";
import { isBackgroundJobEnabled } from "./config/profile.js";

function logViewOnceProbe(event, socket) {
  const seen = new Set();
  const stack = [event.message];
  let found = null;
  while (stack.length) {
    const cur = stack.pop();
    if (!cur || typeof cur !== "object" || seen.has(cur)) continue;
    seen.add(cur);
    for (const type of ["imageMessage", "videoMessage", "audioMessage"]) {
      const c = cur[type];
      if (c && (c.viewOnce || c.mediaKey)) {
        if (c.viewOnce && c.mediaKey) found = { type, content: c };
      }
    }
    for (const v of Object.values(cur)) {
      if (v && typeof v === "object") stack.push(v);
    }
  }
  if (!found) {
    // WhatsApp entregou viewOnce sem mediaKey: pede reenvio ao celular
    try {
      const txt = JSON.stringify(event.message || {});
      if (txt.includes('"viewOnce":true') && socket?.requestPlaceholderResend) {
        socket.requestPlaceholderResend(event.key).catch(() => {});
        infoLog(`[VISU-UNICA] sem mediaKey, reenvio solicitado chat=${event.key?.remoteJid}`);
      }
    } catch {}
    return;
  }
  rememberViewOnceMessage({
    chatJid: event.key?.remoteJid,
    id: event.key?.id,
    type: found.type,
    content: found.content,
  });
  infoLog(
    `[VISU-UNICA] recebida tipo=${found.type} mediaKey=${found.content.mediaKey ? "sim" : "nao"} directPath=${found.content.directPath ? "sim" : "nao"} chat=${event.key?.remoteJid}`,
  );
}

export function load(socket) {
  const safeEventHandler = async (callback, eventName) => {
    try {
      await callback();
    } catch (error) {
      if (badMacHandler.handleError(error, eventName)) {
        return;
      }
      errorLog(`Erro ao processar evento ${eventName}: ${error.message}`);
      if (error.stack) {
        errorLog(`Stack trace: ${error.stack}`);
      }
    }
  };

  // Inicia rastreamento contínuo e mapeamento de todos os membros nos grupos
  if (isBackgroundJobEnabled("groupTracking")) iniciarRastreamentoGrupos(socket);

  // Inicia lembrete único discreto para leads que pararam no meio da triagem
  if (isBackgroundJobEnabled("leadFollowUp")) iniciarFollowUpLeads(socket);

  // Inicia pesquisa discreta de saída voluntária no PV (com travas anti-ban)
  if (isBackgroundJobEnabled("exitFeedback")) iniciarPesquisaSaida(socket);

  // Inicia convite discreto para criar perfil (!setperfil) no PV, 2-3 min entre envios
  if (isBackgroundJobEnabled("clubJobs")) iniciarConvitePerfil(socket);

  // Melhorias: aniversario, Praiou, ranking/relatorio semanal, PV inativos/fichas
  if (isBackgroundJobEnabled("clubJobs")) iniciarMelhoriasClub(socket);

  // Promoções gamer+futebol (Giro Gamer/Fut): só envia se
  // PROMO_GAMER_FUTEBOL_JIDS (lista) ou PROMO_GAMER_FUTEBOL_JID estiver no .env
  if (isBackgroundJobEnabled("promoGamerFutebol")) iniciarPromoGamerFutebol(socket);

  // FutGamer: export local pro site + Jornal FutGamer (desligado sem
  // FUTGAMER_JORNAL_ENABLED=1 e sem JID em futgamer-groups.json)
  if (isBackgroundJobEnabled("futgamer")) {
    iniciarFutGamerSync();
    iniciarJornalFutGamer(socket);
  }

  // Futebol: bolão automático (só grupo com !bolao auto 1) + alerta de jogo opt-in
  if (isBackgroundJobEnabled("futebolEngajamento")) iniciarFutebolEngajamento(socket);

  // Wishlist gamer: checa preço 11h/19h e avisa no PV quem cadastrou
  if (isBackgroundJobEnabled("wishlistMonitor")) iniciarWishlistMonitor(socket);

  // Dinheiro: polling Pix (60s) + webhook MP local (proxy HTTPS depois)
  if (isBackgroundJobEnabled("dinheiro")) iniciarDinheiro(socket);

  // Histórico inicial sincronizado (HistorySync): atualiza contatos salvos e apenas loga, NUNCA dispara mensagens automáticas
  socket.ev.on("messaging-history.set", async (data) => {
    if (Array.isArray(data?.contacts) && data.contacts.length > 0) {
      upsertSavedContacts(data.contacts);
    }
    infoLog(`[History Sync] Histórico recebido: ${data?.chats?.length || 0} chats, ${data?.messages?.length || 0} mensagens, ${data?.contacts?.length || 0} contatos (salvos rastreados: ${getSavedContactsCount()}).`);
  });

  // Mantém o índice de contatos salvos na agenda sincronizado em tempo real
  socket.ev.on("contacts.upsert", (contacts) => {
    safeEventHandler(() => upsertSavedContacts(contacts), "contacts.upsert");
  });

  socket.ev.on("contacts.update", (contacts) => {
    safeEventHandler(() => upsertSavedContacts(contacts), "contacts.update");
  });

  // Se o índice de contatos salvos ainda estiver vazio, força ressincronização da agenda ao conectar
  let initialContactSyncRequested = false;
  socket.ev.on("connection.update", async ({ connection }) => {
    if (
      connection === "open" &&
      !initialContactSyncRequested &&
      getSavedContactsCount() === 0 &&
      typeof socket.resyncAppState === "function"
    ) {
      initialContactSyncRequested = true;
      try {
        infoLog("[SavedContacts] Índice vazio ao conectar — solicitando sincronização da agenda do WhatsApp...");
        await socket.resyncAppState(["critical_unblock_low"], true);
      } catch (err) {
        errorLog(`[SavedContacts] Falha ao ressincronizar agenda: ${err.message}`);
      }
    }
  });

  socket.ev.on("messages.upsert", ({ messages }) => {
    for (const event of messages || []) {
      const startProcess = Date.now();

      resolveStealthRetry(event);
      logViewOnceProbe(event, socket);
      rememberAudioSticker(event.key?.remoteJid, event.key?.id, event.message);

      safeEventHandler(
        () => onMessage({ socket, event, startProcess }),
        "message",
      );
    }
  });
  socket.ev.on("call", (calls) => {
    safeEventHandler(() => onCall({ socket, calls }), "call");
  });

  socket.ev.on("group-participants.update", (event) => {
    safeEventHandler(
      () => registrarEventoParticipante(socket, event),
      "group-participants.registrar",
    );

    if (event.action !== "add" && event.action !== "remove") {
      return;
    }

    for (const participant of event.participants || []) {
      const jid = participant?.id || participant;

      safeEventHandler(async () => {
        await customMiddleware({
          socket,
          webMessage: null,
          type: "participant",
          action: event.action,
          data: jid,
          commonFunctions: null,
        });

        await onGroupParticipantsUpdate({
          data: jid,
          remoteJid: event.id,
          socket,
          action: event.action,
          author: event.author,
        });
      }, "group");
    }
  });

  process.on("uncaughtException", (error) => {
    if (badMacHandler.handleError(error, "uncaughtException")) {
      return;
    }
    errorLog(`Erro não capturado: ${error.message}`);
  });

  process.on("unhandledRejection", (reason) => {
    if (badMacHandler.handleError(reason, "unhandledRejection")) {
      return;
    }
    errorLog(`Promessa rejeitada não tratada: ${reason}`);
  });
}
