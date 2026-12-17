/**
 * IA local do Rian Bot (modelo próprio servido na VPS via llama.cpp).
 *
 * DESLIGADA por padrão: só funciona com IA_LOCAL_ENABLED=1 no .env E o grupo
 * ligado com `!ia local on`. Sem backend configurado, os comandos respondem
 * honestamente que está em preparação — nunca fingem resultado.
 *
 * Env:
 *   IA_LOCAL_ENABLED=1
 *   IA_LOCAL_URL=http://127.0.0.1:8080/v1/chat/completions (llama.cpp server)
 *   IA_LOCAL_MODEL=rian-bot (nome qualquer, o servidor local ignora)
 *   WHISPER_LOCAL_URL=http://127.0.0.1:8081/transcrever (POST audio cru)
 *   IA_OCR_URL=http://127.0.0.1:8082/ocr (POST {imagem_base64} -> {texto})
 */
import fs from "node:fs";
import { aplicarGuardrailsIa, normalizarComando } from "./iaGuardrails.js";

const CONFIG_DB = process.env.IA_LOCAL_CONFIG_DB || "database/ia-local.json";
const FAQ_DB = "database/faq-grupos.json";
const TIMEOUT_MS = 20000;
const RATE_LIMIT_MS = 15000; // grupo demo/teste: proteção anti-spam
const RATE_LIMIT_DONO_MS = 3000; // dono em teste interno: não travar o teste dele

export const TONS_IA_LOCAL = ["normal", "direto", "divertido", "vendedor", "acolhedor"];

const ultimoUsoPorGrupo = new Map();

function lerJson(caminho, padrao) {
  try {
    return JSON.parse(fs.readFileSync(caminho, "utf-8"));
  } catch {
    return padrao;
  }
}

function salvarJson(caminho, dados) {
  fs.writeFileSync(caminho, JSON.stringify(dados, null, 2));
}

export function iaLocalHabilitadaGlobal() {
  if (process.env.IA_LOCAL_ENABLED !== "1") return false;
  // Kill switch manual (!ialocal off no PV do dono): desliga na hora,
  // sem editar .env nem reiniciar. !ialocal on religa.
  return lerJson(CONFIG_DB, {})?._global?.desligadoManual !== true;
}

export function definirIaLocalGlobal(ligado) {
  const dados = lerJson(CONFIG_DB, {});
  dados._global = { ...(dados._global || {}), desligadoManual: !ligado };
  salvarJson(CONFIG_DB, dados);
  return ligado;
}

export function gruposIaLocalPermitidos() {
  return String(process.env.IA_LOCAL_GRUPOS_PERMITIDOS || "")
    .split(",").map((g) => g.trim()).filter(Boolean);
}

export function backendIaLocalConfigurado() {
  return Boolean(process.env.IA_LOCAL_URL);
}

export function configIaLocalGrupo(remoteJid) {
  const dados = lerJson(CONFIG_DB, {});
  return dados[remoteJid] || { ligado: false, tom: "normal" };
}

export function definirIaLocalGrupo(remoteJid, patch) {
  const dados = lerJson(CONFIG_DB, {});
  dados[remoteJid] = { ...configIaLocalGrupo(remoteJid), ...patch };
  salvarJson(CONFIG_DB, dados);
  return dados[remoteJid];
}

export function iaLocalAtivaNoGrupo(remoteJid) {
  if (!iaLocalHabilitadaGlobal() || !backendIaLocalConfigurado()) return false;
  const cfg = configIaLocalGrupo(remoteJid);
  if (!cfg.ligado) return false;
  // Escopo teste interno: só grupo marcado interno pelo dono
  // (!ia local on, restrito ao dono) ou na allowlist do .env.
  // Grupo comum de membro/cliente nunca usa IA local nesta fase.
  return cfg.interno === true || gruposIaLocalPermitidos().includes(remoteJid);
}

export function limparTagsIa(texto) {
  return String(texto || "")
    .replace(/<(think|tool_call)>[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/?(think|tool_call)>/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extrai o texto da resposta do llama.cpp.
 * O servidor pode devolver content vazio e a resposta em reasoning_content
 * (quando o modelo emite só tags <think>/<tool_call>) — ler os dois campos,
 * com strip de tags. Sem texto em nenhum, retorna "" e quem chama faz fallback.
 */
export function extrairTextoIaLocal(dados) {
  const mensagem = dados?.choices?.[0]?.message || {};
  const campos = [mensagem.content, mensagem.reasoning_content];
  for (const bruto of campos) {
    const limpo = limparTagsIa(bruto);
    if (limpo) return limpo;
  }
  // Resposta inteira dentro das tags: remove só os marcadores, mantém o texto.
  for (const bruto of campos) {
    const semMarcadores = String(bruto || "")
      .replace(/<\/?(think|tool_call)>/gi, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (semMarcadores) return semMarcadores;
  }
  return "";
}

export function checarRateLimitIaLocal(remoteJid, { internoDono = false, agora = Date.now() } = {}) {
  const limiteMs = internoDono ? RATE_LIMIT_DONO_MS : RATE_LIMIT_MS;
  const ultimo = ultimoUsoPorGrupo.get(remoteJid) || 0;
  const restante = Math.ceil((limiteMs - (agora - ultimo)) / 1000);
  if (ultimo && restante > 0) {
    const onde = String(remoteJid || "").endsWith("@g.us") ? " neste grupo" : "";
    throw new Error(`Aguarde ${restante}s antes de usar a IA local de novo${onde}.`);
  }
  ultimoUsoPorGrupo.set(remoteJid, agora);
}

/**
 * Chama o modelo local (API compatível com OpenAI do llama.cpp server).
 * Lança erro limpo se desligado/sem backend/timeout — quem chama decide o fallback.
 */
let cacheComandosValidos = null;

/**
 * Allowlist real de comandos (nomes + aliases do registro do bot,
 * SEM comandos de dono — a IA nunca deve sugerir comando owner).
 * Carregada uma vez, do próprio bot: nada de lista manual desatualizada.
 */
export async function comandosValidosIaLocal() {
  if (cacheComandosValidos) return cacheComandosValidos;
  try {
    const { readCommandImports } = await import("../utils/index.js");
    const importados = await readCommandImports();
    const validos = new Set(["menu"]);
    for (const [escopo, comandos] of Object.entries(importados)) {
      if (escopo === "owner") continue;
      for (const cmd of comandos || []) {
        for (const nome of cmd?.commands || []) {
          const norm = normalizarComando(nome);
          if (norm) validos.add(norm);
        }
      }
    }
    cacheComandosValidos = validos;
  } catch {
    // Sem registro, só !menu passa: inventado continua barrado.
    cacheComandosValidos = new Set(["menu"]);
  }
  return cacheComandosValidos;
}

let filaIaLocal = Promise.resolve();

export function chamarIaLocal(opcoes) {
  // Fila de 1 por vez: VPS CPU serve uma conversa local de cada vez.
  const execucao = filaIaLocal.then(() => chamarIaLocalInterno(opcoes));
  filaIaLocal = execucao.catch(() => {});
  return execucao;
}

async function chamarIaLocalInterno({ remoteJid, sistema, usuario, contexto, maxTokens = 500, internoDono = false }) {
  if (!iaLocalHabilitadaGlobal()) throw new Error("IA local desligada (flag).");
  if (!backendIaLocalConfigurado()) throw new Error("IA local sem backend configurado.");
  if (!internoDono && !iaLocalAtivaNoGrupo(remoteJid)) {
    throw new Error("IA local fora do escopo interno neste grupo.");
  }
  checarRateLimitIaLocal(remoteJid || "pv", { internoDono });

  const resposta = await fetch(process.env.IA_LOCAL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.IA_LOCAL_MODEL || "rian-bot",
      messages: [
        { role: "system", content: sistema },
        { role: "user", content: usuario },
      ],
      max_tokens: maxTokens,
      temperature: 0.2, // mesma da prova aprovada (39/39 com guardrails)
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!resposta.ok) throw new Error(`IA local respondeu ${resposta.status}.`);
  const dados = await resposta.json();
  const bruto = extrairTextoIaLocal(dados);
  if (!bruto) throw new Error("IA local respondeu vazio.");
  // Travas determinísticas antes de qualquer resposta sair:
  // comando inventado, preço fora do contexto, menor por contexto,
  // golpe/sigilo sem caminho admin e dado pessoal são corrigidos aqui.
  const { texto } = aplicarGuardrailsIa(bruto, {
    sistema,
    usuario,
    contexto,
    comandosValidos: await comandosValidosIaLocal(),
  });
  if (!texto) throw new Error("IA local respondeu vazio após guardrails.");
  return texto;
}

export async function transcreverLocal(audioBuffer, mimeType) {
  const url = process.env.WHISPER_LOCAL_URL;
  if (!iaLocalHabilitadaGlobal() || !url) return null;
  const resposta = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": mimeType || "audio/ogg" },
    body: audioBuffer,
    signal: AbortSignal.timeout(60000),
  });
  if (!resposta.ok) throw new Error(`Whisper local respondeu ${resposta.status}.`);
  const dados = await resposta.json().catch(() => ({}));
  return limparTagsIa(dados.texto || dados.text || "");
}

export async function ocrLocal(imagemBuffer) {
  const url = process.env.IA_OCR_URL;
  if (!iaLocalHabilitadaGlobal() || !url) return null;
  const resposta = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imagem_base64: imagemBuffer.toString("base64") }),
    signal: AbortSignal.timeout(30000),
  });
  if (!resposta.ok) throw new Error(`OCR local respondeu ${resposta.status}.`);
  const dados = await resposta.json().catch(() => ({}));
  return String(dados.texto || dados.text || "").trim();
}

// ---- FAQ por grupo/numero (sem dado pessoal: só pergunta/resposta do negócio) ----

export function listarFaq(remoteJid) {
  const dados = lerJson(FAQ_DB, {});
  return Array.isArray(dados[remoteJid]) ? dados[remoteJid] : [];
}

export function adicionarFaq(remoteJid, pergunta, resposta) {
  const dados = lerJson(FAQ_DB, {});
  const lista = Array.isArray(dados[remoteJid]) ? dados[remoteJid] : [];
  if (lista.length >= 30) throw new Error("Limite de 30 perguntas no FAQ deste grupo.");
  lista.push({ pergunta: pergunta.slice(0, 200), resposta: resposta.slice(0, 600) });
  dados[remoteJid] = lista;
  salvarJson(FAQ_DB, dados);
  return lista.length;
}

export function removerFaq(remoteJid, indice) {
  const dados = lerJson(FAQ_DB, {});
  const lista = Array.isArray(dados[remoteJid]) ? dados[remoteJid] : [];
  if (indice < 1 || indice > lista.length) return null;
  const [removida] = lista.splice(indice - 1, 1);
  dados[remoteJid] = lista;
  salvarJson(FAQ_DB, dados);
  return removida;
}

export function buscarFaq(remoteJid, termo) {
  const normalizar = (t) =>
    String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const alvo = normalizar(termo);
  if (!alvo) return null;
  return (
    listarFaq(remoteJid).find(
      (item) => normalizar(item.pergunta).includes(alvo) || alvo.includes(normalizar(item.pergunta)),
    ) || null
  );
}
