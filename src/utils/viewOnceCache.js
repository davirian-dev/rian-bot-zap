/**
 * Cache em memória de mídias de Visualização Única (View Once) recebidas em tempo real.
 *
 * Motivo: quando alguém responde (cita) uma mídia de visualização única com `!revelar`,
 * o WhatsApp remove `mediaKey` e `directPath` de dentro do `quotedMessage`.
 * Guardando o envelope original no momento em que a mensagem chega (`messages.upsert`),
 * conseguimos recuperar a `mediaKey` original pelo `stanzaId` caso o WhatsApp tenha
 * entregue a chave ao dispositivo conectado.
 */

const MAX_CACHE_SIZE = 500;
const TTL_MS = 6 * 60 * 60 * 1000; // 6 horas

// messageId -> { mediaType: "image" | "video" | "audio", content, timestamp }
const viewOnceStore = new Map();

export function hasValidMediaKey(mediaObj) {
  if (!mediaObj || typeof mediaObj !== "object") return false;
  const key = mediaObj.mediaKey;
  if (!key) return false;
  if (Buffer.isBuffer(key) || key instanceof Uint8Array) {
    return key.length > 0;
  }
  if (typeof key === "string") {
    return key.trim().length > 0;
  }
  if (typeof key === "object") {
    return Object.keys(key).length > 0;
  }
  return false;
}

/**
 * Desembrulha camadas de `ephemeralMessage`, `viewOnceMessage*`, etc.
 * Retorna `{ mediaType, content, isViewOnce }` se encontrar imagem, vídeo ou áudio.
 */
export function extractAnyMediaFromMessageObj(msgObj, inheritedViewOnce = false) {
  if (!msgObj || typeof msgObj !== "object") return null;

  const wrappers = [
    ["viewOnceMessage", true],
    ["viewOnceMessageV2", true],
    ["viewOnceMessageV2Extension", true],
    ["ephemeralMessage", inheritedViewOnce],
    ["documentWithCaptionMessage", inheritedViewOnce],
    ["editedMessage", inheritedViewOnce],
  ];

  for (const [wrapperKey, marksViewOnce] of wrappers) {
    const inner = msgObj[wrapperKey]?.message;
    if (inner) {
      const found = extractAnyMediaFromMessageObj(inner, marksViewOnce);
      if (found) return found;
    }
  }

  for (const mediaType of ["image", "video", "audio"]) {
    const content = msgObj[`${mediaType}Message`];
    if (content && typeof content === "object") {
      const isViewOnce = Boolean(inheritedViewOnce || content.viewOnce);
      return { mediaType, content, isViewOnce };
    }
  }

  return null;
}

export function recordViewOnceMedia(webMessage) {
  const msgId = webMessage?.key?.id;
  if (!msgId || !webMessage?.message) return;

  const extracted = extractAnyMediaFromMessageObj(webMessage.message);
  if (!extracted) return;

  // Cacheia mídias com mediaKey válida (priorizando viewOnce, mas útil também se citada truncada)
  if (!hasValidMediaKey(extracted.content)) return;

  const now = Date.now();
  if (!viewOnceStore.has(msgId) && viewOnceStore.size >= MAX_CACHE_SIZE) {
    for (const [k, v] of viewOnceStore) {
      if (now - v.timestamp > TTL_MS) {
        viewOnceStore.delete(k);
      }
    }
    if (viewOnceStore.size >= MAX_CACHE_SIZE) {
      const oldestKey = viewOnceStore.keys().next().value;
      viewOnceStore.delete(oldestKey);
    }
  }

  viewOnceStore.set(msgId, {
    mediaType: extracted.mediaType,
    content: extracted.content,
    isViewOnce: extracted.isViewOnce,
    timestamp: now,
  });
}

export function getCachedViewOnceMedia(stanzaId) {
  if (!stanzaId) return null;
  const entry = viewOnceStore.get(stanzaId);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > TTL_MS) {
    viewOnceStore.delete(stanzaId);
    return null;
  }
  return entry;
}
