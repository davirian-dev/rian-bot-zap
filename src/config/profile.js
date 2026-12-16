import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROFILES_DIR = path.resolve(__dirname, "..", "..", "profiles");

// Todos os módulos e jobs que existem hoje. Perfil novo entra aqui e nos
// profiles/*.json; o teste de perfis confere que club/demo cobrem tudo.
export const ALL_MODULES = Object.freeze([
  "core",
  "club",
  "futebol",
  "gamer",
  "ia",
  "midia",
  "jogos",
  "dev",
  "dinheiro",
]);

export const ALL_BACKGROUND_JOBS = Object.freeze([
  "groupTracking",
  "leadFollowUp",
  "exitFeedback",
  "dailyNewsDigest",
  "weeklyAgenda",
  "clubJobs",
  "promoGamerFutebol",
  "futebolEngajamento",
  "wishlistMonitor",
  "dinheiro",
  "iaGrupos",
  "futgamer",
]);

function parseCsvList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function freezeProfile({ id, botName, botEmoji, prefix, modules, backgroundJobs, menu, disabledCommands }) {
  return Object.freeze({
    id,
    botName,
    botEmoji,
    prefix,
    modules: Object.freeze(modules),
    modulesSet: new Set(modules),
    backgroundJobs: Object.freeze({ ...backgroundJobs }),
    menu: Object.freeze({ ...(menu || {}) }),
    disabledCommands: Object.freeze(disabledCommands),
    disabledCommandsSet: new Set(disabledCommands),
  });
}

// Sem BOT_PROFILE o bot roda exatamente como sempre rodou: todos os módulos
// e jobs ligados, nenhum comando desativado. É o padrão da instância atual;
// perfil só entra quando a instância sobe com BOT_PROFILE=<perfil> no ambiente.
function permissiveProfile(id = "tudo") {
  return freezeProfile({
    id,
    botName: "Club Casalzaum",
    botEmoji: "👑",
    prefix: "!",
    modules: [...ALL_MODULES],
    backgroundJobs: Object.fromEntries(ALL_BACKGROUND_JOBS.map((job) => [job, true])),
    menu: { style: "club" },
    disabledCommands: [],
  });
}

export function loadBotProfile(profileName = process.env.BOT_PROFILE, envOverrides = process.env) {
  const requested = String(profileName || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");

  if (!requested) {
    return permissiveProfile();
  }

  let targetPath = path.join(PROFILES_DIR, `${requested}.json`);
  if (!fs.existsSync(targetPath)) {
    // Nome errado não pode virar "tudo ligado" numa instância de aluguel/demo:
    // cai no perfil enxuto e avisa no log.
    console.warn(`[Profile] Perfil "${requested}" não encontrado em ${targetPath}. Usando fallback "padrao".`);
    targetPath = path.join(PROFILES_DIR, "padrao.json");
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

  return freezeProfile({
    id: String(raw.id || requested).toLowerCase(),
    botName,
    botEmoji,
    prefix,
    modules,
    backgroundJobs: raw.backgroundJobs || {},
    menu: raw.menu || {},
    disabledCommands,
  });
}

function loadActiveProfile() {
  try {
    return loadBotProfile();
  } catch (error) {
    // Perfil quebrado não derruba o bot: sobe permissivo e grita no log.
    // O !menudono mostra o perfil ativo, então dá pra ver o fallback.
    console.error(`[Profile] Falha ao carregar BOT_PROFILE="${process.env.BOT_PROFILE}": ${error.message}. Subindo permissivo (tudo ligado).`);
    return permissiveProfile("tudo-fallback-erro");
  }
}

export const ACTIVE_PROFILE = loadActiveProfile();
export const BOT_PROFILE_NAME = ACTIVE_PROFILE.id;

export function isModuleEnabled(moduleName) {
  return ACTIVE_PROFILE.modulesSet.has(String(moduleName || "").trim().toLowerCase());
}

export function isBackgroundJobEnabled(jobName) {
  return Boolean(ACTIVE_PROFILE.backgroundJobs?.[jobName]);
}
