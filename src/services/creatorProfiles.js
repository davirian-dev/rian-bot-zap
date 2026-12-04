import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { salvarDadosPainelPrivados } from "./clubCasalzaumSync.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROFILES_DB = path.resolve(
  __dirname,
  "../../database/perfis-criadores.json"
);

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function loadCreatorProfiles() {
  try {
    if (fs.existsSync(PROFILES_DB)) {
      return JSON.parse(fs.readFileSync(PROFILES_DB, "utf-8") || "{}");
    }
  } catch (_) {}
  return {};
}

export function saveCreatorProfiles(data) {
  fs.mkdirSync(path.dirname(PROFILES_DB), { recursive: true });
  fs.writeFileSync(PROFILES_DB, JSON.stringify(data, null, 2), "utf-8");
  salvarDadosPainelPrivados("perfis-criadores", Object.values(data));
}

export function getCreatorProfile(userDigits) {
  if (!userDigits) return null;
  const profiles = loadCreatorProfiles();
  return profiles[userDigits] || null;
}

export function saveCreatorProfile(userDigits, profileData) {
  const profiles = loadCreatorProfiles();
  const existing = profiles[userDigits] || {};
  const updated = {
    ...existing,
    ...profileData,
    id: userDigits,
    updatedAt: new Date().toISOString(),
  };
  profiles[userDigits] = updated;
  saveCreatorProfiles(profiles);
  return updated;
}

export function searchCreatorProfiles(query) {
  const term = normalizeText(query);
  if (!term) return [];

  const profiles = Object.values(loadCreatorProfiles());
  return profiles.filter((p) => {
    const haystack = normalizeText(
      [
        p.nomeArtistico,
        p.pronomes,
        p.cidade,
        p.nicho,
        p.plataformas,
        p.collab ? "collab sim aberto" : "nao fechado",
      ].join(" ")
    );
    return haystack.includes(term);
  });
}
