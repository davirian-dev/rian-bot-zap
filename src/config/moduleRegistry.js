import { ACTIVE_PROFILE } from "./profile.js";

const CLUB_ONLY_COMMANDS = new Set([
  "menuclube",
  "casalzaum",
  "comofunciona",
  "grupos",
  "kamaclub",
  "vip",
  "pack3",
  "pix10",
  "pix69",
  "triagem",
  "perfil",
  "setperfil",
  "meioliberal",
  "contoerotico",
  "desafiohot",
  "quizliberal",
  "modo-hot",
  "anuncio-vip",
  "chamar-perfil-pv",
  "aprovar-comunidade",
  "saude",
  "privacidade",
  "pv",
  "dadoerotico",
  "fetiche",
  "roleta-fetiches",
  "forcahot",
  "garrafahot",
  "fariaounaofaria",
  "drink",
  "ngl",
  "verdadeoudesafio",
  "roleta",
  "shippar",
  "batebola",
  "matchcollab",
  "beijar",
  "indicar",
]);

const FUTEBOL_COMMANDS = new Set([
  "brasileirao",
  "partidas",
  "ondepassa",
  "tabela",
  "artilharia",
  "bolao",
  "menufutebol",
]);

const GAMER_COMMANDS = new Set(["menugamer"]);

function normalizeCommandKey(value) {
  return String(value || "").trim().toLowerCase();
}

export function resolveCommandModules(commandObj, filePath = "") {
  if (Array.isArray(commandObj?.modules) && commandObj.modules.length > 0) {
    return commandObj.modules.map(normalizeCommandKey).filter(Boolean);
  }

  if (typeof commandObj?.module === "string" && commandObj.module.trim()) {
    return [commandObj.module.trim().toLowerCase()];
  }

  const normalizedPath = String(filePath || "").replace(/\\/g, "/").toLowerCase();
  if (normalizedPath.includes("/commands/member/liberal/")) {
    return ["club"];
  }
  if (normalizedPath.includes("/commands/member/futebol/")) {
    return ["futebol"];
  }
  if (normalizedPath.includes("/commands/member/gamer/")) {
    return ["gamer"];
  }

  const keys = [
    normalizeCommandKey(commandObj?.name),
    ...(Array.isArray(commandObj?.commands) ? commandObj.commands.map(normalizeCommandKey) : []),
  ].filter(Boolean);

  for (const key of keys) {
    if (CLUB_ONLY_COMMANDS.has(key)) return ["club"];
    if (FUTEBOL_COMMANDS.has(key)) return ["futebol"];
    if (GAMER_COMMANDS.has(key)) return ["gamer"];
  }

  return ["core"];
}

export function resolveCommandModule(commandObj, filePath = "") {
  return resolveCommandModules(commandObj, filePath)[0];
}

export function isCommandAllowedForProfile(commandObj, filePath = "", profile = ACTIVE_PROFILE) {
  if (!commandObj) return false;

  const keys = [
    normalizeCommandKey(commandObj?.name),
    ...(Array.isArray(commandObj?.commands) ? commandObj.commands.map(normalizeCommandKey) : []),
  ].filter(Boolean);

  if (profile.disabledCommandsSet && keys.some((key) => profile.disabledCommandsSet.has(key))) {
    return false;
  }

  const mods = resolveCommandModules(commandObj, filePath);
  return mods.some((mod) => profile.modulesSet.has(mod));
}
