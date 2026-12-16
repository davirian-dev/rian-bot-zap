import { ACTIVE_PROFILE } from "./profile.js";

/**
 * Módulo de cada comando, pros perfis multi-instância (profiles/*.json).
 * Comando sem classificação cai em "core" (ligado em todo perfil), então
 * comando específico de um projeto precisa entrar num conjunto abaixo ou
 * morar na pasta do módulo (member/liberal, member/futebol, etc.).
 * Comando de dono (scope "owner") ignora módulo — dono administra qualquer
 * instância — mas respeita disabledCommands do perfil.
 */

const CLUB_ONLY_COMMANDS = new Set([
  "menuclube",
  "casalzaum",
  "comofunciona",
  "grupos",
  "regras",
  "kamaclub",
  "vip",
  "pack3",
  "pix10",
  "pix69",
  "triagem",
  "perfil",
  "setperfil",
  "aniversario",
  "praiou",
  "festa",
  "collab",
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
  "indicacao",
  "enquete-casal",
  "acervo",
  "carteira",
  "denunciar",
  "ebooks",
  "encontro",
  "evento",
  "guia",
  "legenda",
  "mimo",
  "perfis",
  "planos",
  "site",
  "trabalhar",
  "trocar",
  "vitrine",
  "webhooks",
  "aprovar",
  "enviar-portaria",
  "membros",
  "verificar",
]);

const FUTEBOL_COMMANDS = new Set([
  "brasileirao",
  "partidas",
  "ondepassa",
  "tabela",
  "artilharia",
  "aovivo",
  "jogoshoje",
  "proximojogo",
  "ultimosjogos",
  "bolao",
  "alerta",
  "alerta-jogo",
  "alertajogo",
  "menufutebol",
  "menu-futebol",
]);

const GAMER_COMMANDS = new Set([
  "menugamer",
  "menu-gamer",
  "jogo",
  "live",
  "wishlist",
  "epicgratis",
  "promojogo",
  "steam",
  "minecraft",
  "pokemon",
  "fortnite",
  "promogamer",
  "jogosgratis",
  "quizgamer",
  "squad",
  "torneio",
  "manga",
  "sorteartimes",
]);

const IA_COMMANDS = new Set([
  "ia",
  "menuia",
  "ia-esquecer",
  "transcrever",
  "resumo",
  "faq",
  "comprovante",
  "roteiro",
]);

const MIDIA_COMMANDS = new Set([
  "menumidias",
  "sticker",
  "sticker-audio",
  "stickeraudio",
  "audiosticker",
  "auto-sticker",
  "attp",
  "ttp",
  "brat",
  "bratvid",
  "removebg",
  "rename",
  "to-gif",
  "to-image",
  "to-mp3",
  "react-sticker",
  "efeitos-audio",
  "emoji-mix",
  "topdf",
  "ocr",
  "checarlink",
  "anime",
  "dorama",
  "gimage",
  "googlesearch",
  "tiktok",
  "aptoide",
  "uptodown",
  "apkpure",
  "fdroid",
  "apkmirror",
]);

const JOGOS_COMMANDS = new Set([
  "jogos",
  "menujogos",
  "menu-jogos",
  "daily",
  "pescar",
  "casamento",
  "metadinha",
  "anagrama",
  "cacapalavras",
  "qc",
  "fake-chat",
  "level",
  "rank",
]);

const DEV_COMMANDS = new Set(["status", "ssl", "pagespeed", "deploy"]);

const DINHEIRO_COMMANDS = new Set([
  "loja",
  "menuloja",
  "carrinho",
  "pagamento",
  "renovar",
  "achadinhos",
  "produto",
  "oferta",
  "pedidos",
  "aluguel",
  // Lote cliente (plano Completo; gate de plano em clientePlano.js)
  "catalogo",
  "agendar",
  "cobrar",
  // "cliente" e "relatorio" ficam em core: setup vale em todo plano,
  // relatório é barrado pelo gate de plano (Médio+), não pelo módulo.
]);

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

  const keys = [
    normalizeCommandKey(commandObj?.name),
    ...(Array.isArray(commandObj?.commands) ? commandObj.commands.map(normalizeCommandKey) : []),
  ].filter(Boolean);

  for (const key of keys) {
    if (CLUB_ONLY_COMMANDS.has(key)) return ["club"];
    if (DINHEIRO_COMMANDS.has(key)) return ["dinheiro"];
    if (DEV_COMMANDS.has(key)) return ["dev"];
    if (FUTEBOL_COMMANDS.has(key)) return ["futebol"];
    if (GAMER_COMMANDS.has(key)) return ["gamer"];
    if (IA_COMMANDS.has(key)) return ["ia"];
    if (MIDIA_COMMANDS.has(key)) return ["midia"];
    if (JOGOS_COMMANDS.has(key)) return ["jogos"];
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
  if (normalizedPath.includes("/commands/member/ia/")) {
    return ["ia"];
  }
  if (
    normalizedPath.includes("/commands/member/downloads/") ||
    normalizedPath.includes("/commands/member/canvas/")
  ) {
    return ["midia"];
  }
  if (
    normalizedPath.includes("/commands/member/jogos/") ||
    normalizedPath.includes("/commands/member/funny/") ||
    normalizedPath.includes("/commands/member/games/")
  ) {
    return ["jogos"];
  }

  return ["core"];
}

export function resolveCommandModule(commandObj, filePath = "") {
  return resolveCommandModules(commandObj, filePath)[0];
}

export function isCommandAllowedForProfile(commandObj, filePath = "", profile = ACTIVE_PROFILE, scope = "") {
  if (!commandObj) return false;

  const keys = [
    normalizeCommandKey(commandObj?.name),
    ...(Array.isArray(commandObj?.commands) ? commandObj.commands.map(normalizeCommandKey) : []),
  ].filter(Boolean);

  if (profile.disabledCommandsSet && keys.some((key) => profile.disabledCommandsSet.has(key))) {
    return false;
  }

  // Dono administra qualquer instância (menudono, aluguel, on/off...).
  if (scope === "owner") return true;

  const mods = resolveCommandModules(commandObj, filePath);
  return mods.some((mod) => profile.modulesSet.has(mod));
}
