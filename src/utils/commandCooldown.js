/**
 * Cooldown e cota diária por usuário para comandos que consomem créditos
 * da Spider X API (Vozes/Áudio IA, Imagem IA, Texto IA e Downloads).
 * Dono do bot é isento (verificado em dynamicCommand.js).
 */

const AUDIO_AI_COMMANDS = new Set([
  "voz-neymar",
  "voz-capitao-nascimento",
  "voz-goku",
  "voz-isabela",
  "voz-lula",
  "voz-bolsonaro",
  "voz-famoso",
  "tts",
  "transcrever",
]);

const IMAGE_AI_COMMANDS = new Set([
  "flux",
  "recraft",
  "recraft-v2",
  "hy-image",
  "ia-sticker",
  "removebg",
  "remove-bg",
]);

const TEXT_AI_COMMANDS = new Set([
  "claude-haiku-5-5",
  "deepseek",
  "deepseek41",
  "deepseek-v4-1-flash",
  "glm",
  "glm-5-3-flash",
  "gpt6",
  "gpt-6-luna",
  "gpt-5-6-luna",
  "gpt-5-mini",
  "gemini",
  "qwen",
  "qwen37",
  "qwen-3-7-flash",
  "qwen-3-8-flash",
]);

const DOWNLOAD_COMMANDS = new Set([
  "play-audio",
  "play-video",
  "instagram",
  "tik-tok",
  "tik-tok-audio",
  "facebook",
  "pinterest",
  "x-twitter",
  "yt-mp3",
  "yt-mp4",
  "sticker-audio",
  "audiosticker",
]);

const CATEGORY_CONFIG = {
  "audio-ai": {
    cooldownMs: 180_000, // 3 minutos
    dailyLimit: 4,
    label: "áudio/voz por IA",
  },
  "image-ai": {
    cooldownMs: 120_000, // 2 minutos
    dailyLimit: 4,
    label: "imagem por IA",
  },
  "text-ai": {
    cooldownMs: 25_000, // 25 segundos
    dailyLimit: 15,
    label: "IA de texto",
  },
  download: {
    cooldownMs: 20_000, // 20 segundos
    dailyLimit: 15,
    label: "download/mídia",
  },
};

const MAX_ENTRIES = 2000;
const lastUsage = new Map();
const dailyUsage = new Map();

function getTodayBrtKey() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Sao_Paulo",
  });
}

function getCategory(commandName) {
  if (!commandName) return null;
  if (AUDIO_AI_COMMANDS.has(commandName)) return "audio-ai";
  if (IMAGE_AI_COMMANDS.has(commandName)) return "image-ai";
  if (TEXT_AI_COMMANDS.has(commandName)) return "text-ai";
  if (DOWNLOAD_COMMANDS.has(commandName)) return "download";
  return null;
}

export function hasCommandCooldown(commandName) {
  return getCategory(commandName) !== null;
}

export function checkCommandCooldown(commandName, userId) {
  const category = getCategory(commandName);
  if (!category || !userId) {
    return { allowed: true, remainingSeconds: 0 };
  }

  const config = CATEGORY_CONFIG[category];
  const key = `${userId}::${category}`;
  const now = Date.now();
  const today = getTodayBrtKey();

  // 1. Verifica cota diária (reseta à meia-noite BRT)
  const dailyEntry = dailyUsage.get(key);
  const currentCount =
    dailyEntry && dailyEntry.date === today ? dailyEntry.count : 0;

  if (currentCount >= config.dailyLimit) {
    return {
      allowed: false,
      reason: "daily_limit",
      dailyLimit: config.dailyLimit,
      categoryLabel: config.label,
      remainingSeconds: 0,
    };
  }

  // 2. Verifica cooldown entre chamadas
  const prev = lastUsage.get(key) || 0;
  const elapsed = now - prev;

  if (elapsed < config.cooldownMs) {
    return {
      allowed: false,
      reason: "cooldown",
      categoryLabel: config.label,
      remainingSeconds: Math.ceil((config.cooldownMs - elapsed) / 1000),
    };
  }

  // 3. Registra uso
  if (!lastUsage.has(key) && lastUsage.size >= MAX_ENTRIES) {
    const oldest = lastUsage.keys().next().value;
    lastUsage.delete(oldest);
  }
  lastUsage.set(key, now);

  if (!dailyUsage.has(key) && dailyUsage.size >= MAX_ENTRIES) {
    const oldest = dailyUsage.keys().next().value;
    dailyUsage.delete(oldest);
  }
  dailyUsage.set(key, { date: today, count: currentCount + 1 });

  return {
    allowed: true,
    remainingSeconds: 0,
    remainingDaily: config.dailyLimit - (currentCount + 1),
  };
}
