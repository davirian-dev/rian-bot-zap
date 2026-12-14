import { getGeminiApiKeyFromDb } from "../utils/database.js";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash-lite";
const DEFAULT_TIMEOUT_MS = 45_000;

export function getGeminiApiKey() {
  const key = String(
    process.env.GEMINI_API_KEY || getGeminiApiKeyFromDb() || process.env.OPENROUTER_API_KEY || ""
  ).trim();
  if (!key || key.toLowerCase() === "sua chave api aqui") {
    return "";
  }
  return key;
}

async function chamarOpenRouter({ sistema, contents, maxTokens, temperature, timeoutMs }) {
  const messages = [];
  if (sistema) messages.push({ role: "system", content: sistema });
  for (const c of contents || []) {
    const texto = (c.parts || []).map((x) => x.text || "").join("\n");
    if (texto) messages.push({ role: c.role === "model" ? "assistant" : "user", content: texto });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
      body: JSON.stringify({ model: process.env.OPENROUTER_MODEL || "google/gemini-2.5-flash-lite", messages, max_tokens: maxTokens, temperature }),
      signal: controller.signal,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d?.error?.message || `HTTP ${r.status}`);
    const texto = d?.choices?.[0]?.message?.content?.trim();
    if (!texto) throw new Error("A IA não retornou texto.");
    return texto;
  } finally { clearTimeout(timer); }
}

export async function chamarGemini({
  sistema,
  contents,
  maxTokens = 1200,
  temperature = 0.8,
  model,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const apiKey = getGeminiApiKey();

  if (!apiKey) {
    throw new Error("A chave GEMINI_API_KEY não foi configurada.");
  }
  if (!process.env.GEMINI_API_KEY && !getGeminiApiKeyFromDb() && process.env.OPENROUTER_API_KEY) {
    return chamarOpenRouter({ sistema, contents, maxTokens, temperature, timeoutMs });
  }

  const modelo = String(
    model || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL
  ).trim();

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelo
  )}:generateContent`;

  const body = {
    contents,
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens,
    },
  };

  if (typeof sistema === "string" && sistema.trim()) {
    body.systemInstruction = {
      parts: [{ text: sistema.trim() }],
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resposta = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {
      throw new Error(dados?.error?.message || `HTTP ${resposta.status}`);
    }

    const resultado = (dados?.candidates?.[0]?.content?.parts || [])
      .map((parte) => parte?.text || "")
      .join("\n")
      .trim();

    if (!resultado) {
      throw new Error("A IA não retornou texto.");
    }

    return resultado;
  } finally {
    clearTimeout(timer);
  }
}
