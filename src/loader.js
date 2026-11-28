/**
 * Este script é responsável
 * por carregar os eventos
 * que serão escutados pelo
 * socket do WhatsApp.
 *
 * @author Dev Gui
 */
import { onCall } from "./middlewares/onCall.js";
import { onMessagesUpsert } from "./middlewares/onMesssagesUpsert.js";
import { badMacHandler } from "./utils/badMacHandler.js";
import { errorLog, infoLog } from "./utils/logger.js";
import { processPendingConversations } from "./services/pendingResponder.js";
import { registrarEventoParticipante, iniciarRastreamentoGrupos } from "./services/groupMembersSaver.js";
import { onGroupParticipantsUpdate } from "./middlewares/onGroupParticipantsUpdate.js";
import { upsertSavedContacts, getSavedContactsCount } from "./services/savedContacts.js";

export function load(socket) {
  const safeEventHandler = async (callback, data, eventName) => {
    try {
      await callback(data);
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
  iniciarRastreamentoGrupos(socket);

  // Escuta entrada e saída de membros em grupos em tempo real
  socket.ev.on("group-participants.update", async (data) => {
    safeEventHandler(
      async () => {
        // 1. Salva contato e triagem
        await registrarEventoParticipante(socket, data);

        // 2. Dispara mensagem de boas-vindas / saída
        const { id: remoteJid, participants, action } = data;
        if (remoteJid && participants && participants.length) {
          for (const p of participants) {
            await onGroupParticipantsUpdate({
              data: p,
              remoteJid,
              socket,
              action,
            });
          }
        }
      },
      data,
      "group-participants.update"
    );
  });

  // Histórico inicial sincronizado (HistorySync): atualiza contatos salvos e apenas loga, NUNCA dispara mensagens automáticas
  socket.ev.on("messaging-history.set", async (data) => {
    if (Array.isArray(data?.contacts) && data.contacts.length > 0) {
      upsertSavedContacts(data.contacts);
    }
    infoLog(`[History Sync] Histórico recebido: ${data?.chats?.length || 0} chats, ${data?.messages?.length || 0} mensagens, ${data?.contacts?.length || 0} contatos (salvos rastreados: ${getSavedContactsCount()}).`);
  });

  // Mantém o índice de contatos salvos na agenda sincronizado em tempo real
  socket.ev.on("contacts.upsert", (contacts) => {
    safeEventHandler(
      () => upsertSavedContacts(contacts),
      contacts,
      "contacts.upsert",
    );
  });

  socket.ev.on("contacts.update", (contacts) => {
    safeEventHandler(
      () => upsertSavedContacts(contacts),
      contacts,
      "contacts.update",
    );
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

  socket.ev.on("messages.upsert", async (data) => {
    const startProcess = Date.now();
    safeEventHandler(
      () =>
        onMessagesUpsert({
          socket,
          messages: data.messages,
          startProcess,
        }),
      data,
      "messages.upsert",
    );
  });

  socket.ev.process((events) => {
    if (events?.call?.length) {
      safeEventHandler(
        () => onCall({ socket, calls: events.call }),
        events.call,
        "call",
      );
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
