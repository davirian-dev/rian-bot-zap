import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROFILES_DIR = path.resolve(__dirname, "..", "..", "profiles");

function parseCsvList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function loadBotProfile(profileName = process.env.BOT_PROFILE, envOverrides = process.env) {
  const requested = String(profileName || "club")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "") || "club";

  let targetPath = path.join(PROFILES_DIR, `${requested}.json`);
  if (!fs.existsSync(targetPath)) {
    console.warn(`[Profile] Perfil "${requested}" não encontrado em ${targetPath}. Usando fallback "club".`);
    targetPath = path.join(PROFILES_DIR, "club.json");
  }

  const raw = JSON.parse(fs.readFileSync(targetPath, "utf-8"));

  const envModules = parseCsvList(envOverrides?.BOT_MODULES);
  const baseModules = Array.isArray(raw.modules)
    ? raw.modules.map((m) => String(m).trim().toLowerCase()).filter(Boolean)
    : ["core"];
  const modules = envModules.length > 0 ? envModules : baseModules;

  const baseDisabled = Array.isArray(raw.disabledCommands)
    ? raw.disabledCommands.map((c) => String(c).trim().toLowerCase()).filter(Boolean)
    : [];
  const envDisabled = parseCsvList(envOverrides?.BOT_DISABLED_COMMANDS);
  const disabledCommands = Array.from(new Set([...baseDisabled, ...envDisabled]));

  const prefix =
    (envOverrides?.BOT_PREFIX || envOverrides?.PREFIX || raw.prefix || "!").trim() || "!";
  const botName = (envOverrides?.BOT_NAME || raw.botName || "Davi Bot").trim();
  const botEmoji = (envOverrides?.BOT_EMOJI || raw.botEmoji || "🤖").trim();

  return Object.freeze({
    id: String(raw.id || requested).toLowerCase(),
    botName,
    botEmoji,
    prefix,
    modules: Object.freeze(modules),
    modulesSet: new Set(modules),
    backgroundJobs: Object.freeze({ ...(raw.backgroundJobs || {}) }),
    menu: Object.freeze({ ...(raw.menu || {}) }),
    disabledCommands: Object.freeze(disabledCommands),
    disabledCommandsSet: new Set(disabledCommands),
  });
}

export const ACTIVE_PROFILE = loadBotProfile();
export const BOT_PROFILE_NAME = ACTIVE_PROFILE.id;

export function isModuleEnabled(moduleName) {
  return ACTIVE_PROFILE.modulesSet.has(String(moduleName || "").trim().toLowerCase());
}

export function isBackgroundJobEnabled(jobName) {
  return Boolean(ACTIVE_PROFILE.backgroundJobs?.[jobName]);
}
