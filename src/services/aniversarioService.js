import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadCreatorProfiles, saveCreatorProfile } from "./creatorProfiles.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PENDENTE_FILE = path.resolve(__dirname, "../../database/aniversario-pendente.json");

/** Extrai data de nascimento de um texto: 15/03, 15/03/1990, 15-03-1990, 15.03 */
export function parseNascimento(texto) {
  const m = String(texto || "").match(
    /\b(0?[1-9]|[12]\d|3[01])\s*[/.\-]\s*(0?[1-9]|1[0-2])(?:\s*[/.\-]\s*((?:19|20)\d{2}))?\b/
  );
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const ano = m[3] ? Number(m[3]) : null;
  const maxDia = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
  if (dia > maxDia) return null;
  if (ano && (ano < 1940 || ano > new Date().getFullYear() - 18)) return null;
  return { dia, mes, ano };
}

export function formatarNascimento(n) {
  if (!n?.dia || !n?.mes) return "";
  const dd = String(n.dia).padStart(2, "0");
  const mm = String(n.mes).padStart(2, "0");
  return n.ano ? `${dd}/${mm}/${n.ano}` : `${dd}/${mm}`;
}

function loadPendente() {
  try {
    return JSON.parse(fs.readFileSync(PENDENTE_FILE, "utf-8") || "{}");
  } catch (_) {
    return {};
  }
}

function savePendente(data) {
  try {
    fs.mkdirSync(path.dirname(PENDENTE_FILE), { recursive: true });
    fs.writeFileSync(PENDENTE_FILE, JSON.stringify(data, null, 2));
  } catch (_) {}
}

/** Marca que o bot perguntou o aniversario e aguarda a resposta no PV */
export function marcarPendenteAniversario(userDigits) {
  if (!userDigits) return;
  const data = loadPendente();
  data[userDigits] = Date.now();
  savePendente(data);
}

export function estaPendenteAniversario(userDigits) {
  const data = loadPendente();
  const ts = data[userDigits];
  if (!ts) return false;
  if (Date.now() - ts > 7 * 86400000) {
    delete data[userDigits];
    savePendente(data);
    return false;
  }
  return true;
}

export function limparPendenteAniversario(userDigits) {
  const data = loadPendente();
  if (data[userDigits]) {
    delete data[userDigits];
    savePendente(data);
  }
}

/** Salva o aniversario na ficha existente (cria ficha minima se nao tiver) */
export function salvarAniversario(userDigits, jid, nascimento) {
  const saved = saveCreatorProfile(userDigits, {
    jid: jid || `${userDigits}@s.whatsapp.net`,
    nascimento,
  });
  limparPendenteAniversario(userDigits);
  return saved;
}

/** Aniversariantes de hoje (America/Sao_Paulo) entre as fichas */
export function aniversariantesHoje() {
  const hoje = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date());
  const [dia, mes] = hoje.split("/").map(Number);
  return Object.values(loadCreatorProfiles()).filter(
    (p) => p?.nascimento?.dia === dia && p?.nascimento?.mes === mes
  );
}
