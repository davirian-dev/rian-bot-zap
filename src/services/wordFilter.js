import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FILTER_DB = path.resolve(__dirname, "../../database/filtro-palavras.json");

export const DEFAULT_BLOCKED_WORDS = [
  "viadinho",
  "bichinha",
  "traveco",
  "sapatão nojenta",
  "aberração",
  "cp",
  "pedofilia",
  "menor de idade",
  "novinha de 14",
  "novinha de 15",
  "novinha de 16",
  "novinha de 17",
  "clonagem de cartão",
  "cartao clonado",
  "urubu do pix",
  "dinheiro facil",
];

function normalize(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function loadWordFilters() {
  try {
    if (fs.existsSync(FILTER_DB)) {
      return JSON.parse(fs.readFileSync(FILTER_DB, "utf-8") || "{}");
    }
  } catch (_) {}
  return {};
}

export function saveWordFilters(data) {
  fs.mkdirSync(path.dirname(FILTER_DB), { recursive: true });
  fs.writeFileSync(FILTER_DB, JSON.stringify(data, null, 2), "utf-8");
}

export function getGroupFilter(groupJid) {
  const all = loadWordFilters();
  if (!all[groupJid]) {
    return {
      enabled: false,
      words: [...DEFAULT_BLOCKED_WORDS],
    };
  }
  return all[groupJid];
}

export function setGroupFilterEnabled(groupJid, enabled) {
  const all = loadWordFilters();
  const current = getGroupFilter(groupJid);
  all[groupJid] = { ...current, enabled: Boolean(enabled) };
  saveWordFilters(all);
  return all[groupJid];
}

export function addGroupFilterWord(groupJid, word) {
  const clean = normalize(word).trim();
  if (!clean) return null;
  const all = loadWordFilters();
  const current = getGroupFilter(groupJid);
  if (!current.words.includes(clean)) {
    current.words.push(clean);
  }
  all[groupJid] = current;
  saveWordFilters(all);
  return current;
}

export function removeGroupFilterWord(groupJid, word) {
  const clean = normalize(word).trim();
  const all = loadWordFilters();
  const current = getGroupFilter(groupJid);
  current.words = current.words.filter((w) => normalize(w) !== clean);
  all[groupJid] = current;
  saveWordFilters(all);
  return current;
}

export function findBlockedWord(groupJid, messageText) {
  if (!groupJid || !messageText) return null;
  const config = getGroupFilter(groupJid);
  if (!config.enabled || !Array.isArray(config.words) || config.words.length === 0) {
    return null;
  }

  const normalizedText = normalize(messageText);
  for (const word of config.words) {
    const cleanWord = normalize(word).trim();
    if (!cleanWord) continue;
    const escaped = cleanWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|\\W)${escaped}($|\\W)`, "i");
    if (regex.test(normalizedText)) {
      return word;
    }
  }
  return null;
}
