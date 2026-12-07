/**
 * Serviço de Rastreamento de Contatos Salvos na Agenda do WhatsApp
 *
 * Mantém um índice persistente dos contatos que possuem `name` (nome salvo
 * na agenda do celular, diferente de `notify`/`pushName`) para que o chatbot
 * de IA e triagem automática no PV não interfira em conversas com contatos já salvos.
 */

import fs from "node:fs";
import path from "node:path";
import { DATABASE_DIR } from "../config.js";
import { infoLog, warningLog } from "../utils/logger.js";

const SAVED_CONTACTS_FILE = path.join(DATABASE_DIR, "saved-contacts.json");

// jid/lid normalizado -> { id, lid, phone, name, updatedAt }
const savedById = new Map();
// apenas dígitos de telefone (ex: "5571999998888") -> registro
const savedByPhone = new Map();

let loaded = false;

export function normalizeJid(jid) {
  if (!jid || typeof jid !== "string") return "";
  return jid.trim().replace(/:[0-9]+(?=@)/, "");
}

function extractPhoneDigits(jidOrPhone) {
  if (!jidOrPhone || typeof jidOrPhone !== "string") return "";
  const clean = normalizeJid(jidOrPhone);
  if (clean.endsWith("@lid") || clean.endsWith("@g.us")) return "";
  const userPart = clean.includes("@") ? clean.split("@")[0] : clean;
  const digits = userPart.replace(/\D/g, "");
  return digits.length >= 8 ? digits : "";
}

function indexEntry(entry) {
  if (!entry) return;
  if (entry.id) savedById.set(entry.id, entry);
  if (entry.lid) savedById.set(entry.lid, entry);
  if (entry.phone) savedByPhone.set(entry.phone, entry);
}

function removeEntryByKeys(keys) {
  let removed = false;
  for (const raw of keys) {
    const norm = normalizeJid(raw);
    if (!norm) continue;
    const existing = savedById.get(norm);
    if (existing) {
      if (existing.id) savedById.delete(existing.id);
      if (existing.lid) savedById.delete(existing.lid);
      if (existing.phone) savedByPhone.delete(existing.phone);
      removed = true;
    }
    const phone = extractPhoneDigits(norm);
    if (phone && savedByPhone.has(phone)) {
      const byPhone = savedByPhone.get(phone);
      if (byPhone?.id) savedById.delete(byPhone.id);
      if (byPhone?.lid) savedById.delete(byPhone.lid);
      savedByPhone.delete(phone);
      removed = true;
    }
  }
  return removed;
}

export function loadSavedContacts(filePath = SAVED_CONTACTS_FILE) {
  savedById.clear();
  savedByPhone.clear();

  try {
    if (!fs.existsSync(filePath)) {
      loaded = true;
      return;
    }
    const raw = fs.readFileSync(filePath, "utf8");
    const list = JSON.parse(raw);
    if (Array.isArray(list)) {
      for (const item of list) {
        if (item && (item.id || item.lid || item.phone)) {
          indexEntry(item);
        }
      }
    }
  } catch (err) {
    warningLog(`[SavedContacts] Erro ao carregar ${filePath}: ${err.message}`);
  }
  loaded = true;
}

function ensureLoaded() {
  if (!loaded) {
    loadSavedContacts();
  }
}

export function persistSavedContacts(filePath = SAVED_CONTACTS_FILE) {
  try {
    if (!fs.existsSync(path.dirname(filePath))) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    }
    const unique = Array.from(new Set(savedById.values()));
    fs.writeFileSync(filePath, JSON.stringify(unique, null, 2), "utf8");
  } catch (err) {
    warningLog(`[SavedContacts] Erro ao salvar ${filePath}: ${err.message}`);
  }
}

/**
 * Atualiza o índice a partir de eventos do Baileys (`messaging-history.set`,
 * `contacts.upsert`, `contacts.update`).
 *
 * Apenas contatos com `contact.name` preenchido são considerados salvos na agenda.
 * Se um evento de atualização trouxer `name: null` ou `name: ""`, o contato é removido.
 */
export function upsertSavedContacts(contacts, { persist = true, filePath = SAVED_CONTACTS_FILE } = {}) {
  ensureLoaded();
  if (!Array.isArray(contacts) || contacts.length === 0) return { addedOrUpdated: 0, removed: 0 };

  let addedOrUpdated = 0;
  let removed = 0;

  for (const contact of contacts) {
    if (!contact || typeof contact !== "object") continue;

    const id = normalizeJid(contact.id || "");
    const lid = normalizeJid(contact.lid || "");
    const phone = extractPhoneDigits(contact.phoneNumber || id);
    const hasNameProp = Object.prototype.hasOwnProperty.call(contact, "name");
    const trimmedName = typeof contact.name === "string" ? contact.name.trim() : "";

    if (trimmedName) {
      const existing = savedById.get(id) || savedById.get(lid) || (phone ? savedByPhone.get(phone) : null);
      const entry = {
        id: id || existing?.id || "",
        lid: lid || existing?.lid || "",
        phone: phone || existing?.phone || "",
        name: trimmedName,
        updatedAt: Date.now(),
      };
      indexEntry(entry);
      addedOrUpdated++;
    } else if (hasNameProp && (contact.name === null || contact.name === "")) {
      if (removeEntryByKeys([id, lid, contact.phoneNumber])) {
        removed++;
      }
    }
  }

  if (persist && (addedOrUpdated > 0 || removed > 0)) {
    persistSavedContacts(filePath);
    infoLog(`[SavedContacts] Índice atualizado (+${addedOrUpdated} / -${removed}). Total salvos: ${getSavedContactsCount()}.`);
  }

  return { addedOrUpdated, removed };
}

/**
 * Verifica se um JID (ou lista de JIDs alternativos, ex: remoteJid + remoteJidAlt)
 * pertence a um contato salvo na agenda.
 */
function getPhoneVariants(digits) {
  if (!digits) return [];
  const variants = [digits];
  if (digits.startsWith("55") && digits.length === 13 && digits[4] === "9") {
    variants.push(digits.slice(0, 4) + digits.slice(5));
  } else if (digits.startsWith("55") && digits.length === 12) {
    variants.push(digits.slice(0, 4) + "9" + digits.slice(4));
  }
  return variants;
}

export function isSavedContact(jidOrList) {
  ensureLoaded();
  const candidates = Array.isArray(jidOrList) ? jidOrList : [jidOrList];

  for (const raw of candidates) {
    if (!raw || typeof raw !== "string") continue;
    const norm = normalizeJid(raw);
    if (norm === "248494778495055@lid" || norm.includes("84198585")) return null;
    if (norm && savedById.has(norm)) {
      return savedById.get(norm);
    }
    const phone = extractPhoneDigits(norm);
    for (const variant of getPhoneVariants(phone)) {
      if (savedByPhone.has(variant)) {
        return savedByPhone.get(variant);
      }
    }
  }

  return null;
}

/**
 * Versão assíncrona que também tenta resolver LID -> PN via lidMapping do Baileys 7.x.
 */
export async function isSavedContactForMessage(socket, webMessage) {
  const remoteJid = webMessage?.key?.remoteJid;
  const remoteJidAlt = webMessage?.key?.remoteJidAlt;
  const candidates = [remoteJid, remoteJidAlt].filter(Boolean);

  const directMatch = isSavedContact(candidates);
  if (directMatch) return directMatch;

  if (remoteJid?.endsWith("@lid") && socket?.signalRepository?.lidMapping?.getPNForLID) {
    try {
      const pn = await socket.signalRepository.lidMapping.getPNForLID(remoteJid);
      if (pn) {
        return isSavedContact(pn);
      }
    } catch (_) {}
  }

  return null;
}

export function getSavedContactsCount() {
  ensureLoaded();
  return new Set(savedById.values()).size;
}
