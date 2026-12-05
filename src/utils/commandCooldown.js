/**
 * Cooldown por usuário para comandos que consomem créditos da Spider X API
 * (Audio AI e Image AI). Dono do bot é isento.
 */

const AUDIO_AI_COMMANDS = new Set([
  "voz-neymar",
  "voz-capitao-nascimento",
  "voz-goku",
  "voz-isabela",
  "voz-lula",
  "voz-bolsonaro",
  "voz-famoso",
]);

const IMAGE_AI_COMMANDS = new Set([
  "flux",
  "recraft",
  "recraft-v2",
  "hy-image",
  "ia-sticker",
]);

const TEXT_AI_COMMANDS = new Set([
  "deepseek",
  "deepseek41",
  "glm",
  "gpt6",
  "gpt-5-mini",
  "gemini",
  "qwen",
  "qwen37",
]);

const AUDIO_COOLDOWN_MS = 120_000; // 2 minutos
const IMAGE_COOLDOWN_MS = 60_000;  // 1 minuto
const TEXT_COOLDOWN_MS = 20_000;   // 20 segundos
const MAX_COOLDOWN_ENTRIES = 2000;

const lastUsage = new Map();

export function hasCommandCooldown(commandName) {
  if (!commandName) return false;
  return (
    AUDIO_AI_COMMANDS.has(commandName) ||
    IMAGE_AI_COMMANDS.has(commandName) ||
    TEXT_AI_COMMANDS.has(commandName)
  );
}

export function checkCommandCooldown(commandName, userId) {
  if (!commandName || !userId) return { allowed: true, remainingSeconds: 0 };

  let category = null;
  let cooldownMs = 0;

  if (AUDIO_AI_COMMANDS.has(commandName)) {
    category = "audio-ai";
    cooldownMs = AUDIO_COOLDOWN_MS;
  } else if (IMAGE_AI_COMMANDS.has(commandName)) {
    category = "image-ai";
    cooldownMs = IMAGE_COOLDOWN_MS;
  } else if (TEXT_AI_COMMANDS.has(commandName)) {
    category = "text-ai";
    cooldownMs = TEXT_COOLDOWN_MS;
  } else {
    return { allowed: true, remainingSeconds: 0 };
  }

  const key = `${userId}::${category}`;
  const now = Date.now();
  const prev = lastUsage.get(key) || 0;
  const elapsed = now - prev;

  if (elapsed < cooldownMs) {
    return {
      allowed: false,
      remainingSeconds: Math.ceil((cooldownMs - elapsed) / 1000),
    };
  }

  if (!lastUsage.has(key) && lastUsage.size >= MAX_COOLDOWN_ENTRIES) {
    const oldest = lastUsage.keys().next().value;
    lastUsage.delete(oldest);
  }
  lastUsage.set(key, now);
  return { allowed: true, remainingSeconds: 0 };
}
