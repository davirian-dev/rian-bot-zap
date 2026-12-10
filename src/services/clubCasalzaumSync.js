import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { errorLog, infoLog } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRIVATE_DIR = path.resolve(__dirname, "../../../club-casalzaum/dados_privados/migracao-v4");
const DATASET_FILES = new Map([
  ["contatos-grupos", "contatos-grupos.json"],
  ["dados-triagem", "dados-triagem.json"],
  ["membros-reais", "membros-reais.json"],
  ["perfis-criadores", "perfis-criadores.json"],
  ["blacklist-club", "blacklist-club.json"],
]);
const INITIAL_SYNC_DEBOUNCE_MS = 15 * 1000; // 1º envio após iniciar: 15s
const REMOTE_SYNC_DEBOUNCE_MS = 10 * 60 * 1000; // envios seguintes: máx 1 POST a cada 10 min por dataset
const BACKOFF_ON_ERROR_MS = 30 * 60 * 1000; // pausa de 30 min após HTTP 5xx
const syncQueues = new Map();
const pendingPayloads = new Map();
const syncTimers = new Map();
const lastHashes = new Map();
const backoffUntil = new Map();

function flushRemoteSync(dataset) {
  syncTimers.delete(dataset);
  const payload = pendingPayloads.get(dataset);
  if (!payload) return;
  pendingPayloads.delete(dataset);

  const token = String(process.env.ADMIN_API_TOKEN || "").trim();
  if (!token) return;

  const blockedUntil = backoffUntil.get(dataset) || 0;
  if (Date.now() < blockedUntil) return;

  const hash = crypto.createHash("sha1").update(payload.compact).digest("hex");
  if (lastHashes.get(dataset) === hash) return;

  const endpoint = String(process.env.CLUB_CASALZAUM_ADMIN_API_URL || "https://clubcasalzaum.vercel.app/api/admin-data/").trim();
  const previous = syncQueues.get(dataset) || Promise.resolve();
  const next = previous
    .catch(() => {})
    .then(async () => {
      const response = await fetch(`${endpoint}?dataset=${encodeURIComponent(dataset)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: payload.compact,
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        if (response.status >= 500) {
          backoffUntil.set(dataset, Date.now() + BACKOFF_ON_ERROR_MS);
        }
        throw new Error(`API respondeu HTTP ${response.status}`);
      }
      lastHashes.set(dataset, hash);
      backoffUntil.delete(dataset);
      infoLog(`[ClubCasalzaumSync] ${dataset} sincronizado com o painel privado (${payload.count} registros).`);
    })
    .catch((error) => {
      errorLog(`[ClubCasalzaumSync] Falha ao sincronizar ${dataset} com o painel privado: ${error.message}`);
    })
    .finally(() => {
      if (syncQueues.get(dataset) === next) syncQueues.delete(dataset);
    });
  syncQueues.set(dataset, next);
}

function queueRemoteSync(dataset, compact, count) {
  if (!String(process.env.ADMIN_API_TOKEN || "").trim()) return;

  pendingPayloads.set(dataset, { compact, count });
  if (syncTimers.has(dataset)) return;

  const delayMs = lastHashes.has(dataset) ? REMOTE_SYNC_DEBOUNCE_MS : INITIAL_SYNC_DEBOUNCE_MS;
  const timer = setTimeout(() => flushRemoteSync(dataset), delayMs);
  if (typeof timer.unref === "function") timer.unref();
  syncTimers.set(dataset, timer);
}

/** Persiste cópia local privada e, se configurado, sincroniza com a API autenticada do Vercel (com debounce). */
export function salvarDadosPainelPrivados(dataset, lista) {
  const filename = DATASET_FILES.get(dataset);
  if (!filename || !Array.isArray(lista)) return false;

  const serialized = JSON.stringify(lista, null, 2);
  try {
    if (fs.existsSync(path.resolve(__dirname, "../../../club-casalzaum"))) {
      fs.mkdirSync(PRIVATE_DIR, { recursive: true });
      fs.writeFileSync(path.join(PRIVATE_DIR, filename), `${serialized}\n`, { encoding: "utf-8", mode: 0o600 });
    }
  } catch (error) {
    errorLog(`[ClubCasalzaumSync] Falha ao salvar cópia local privada de ${dataset}: ${error.message}`);
  }

  queueRemoteSync(dataset, JSON.stringify(lista), lista.length);
  return true;
}
