/**
 * Pesquisa Discreta de Saída no PV (Anti-ban)
 * - Dispara apenas em saída voluntária (ignora kick de ADM, blacklist e grupos internos/teste)
 * - Só envia se a pessoa saiu de TODOS os grupos oficiais da comunidade; se ainda estiver em algum, cancela
 * - Delay humano de 10–15 min + janela 09:00–21:30 BRT
 * - Cooldown global de 30 dias por pessoa + teto de 8 envios/dia
 * - Captura a resposta no PV (até 24h), salva em database/feedback-saidas.json e avisa o dono
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OWNER_LID } from "../config.js";
import { getActiveSocket } from "../connection.js";
import { loadBlacklist } from "../commands/admin/blacklist.js";
import { pessoaAindaEmGrupoOficial } from "./groupMembersSaver.js";
import { onlyNumbers } from "../utils/index.js";
import { errorLog, infoLog, warningLog } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.resolve(__dirname, "../../database/feedback-saidas.json");

const CHECK_INTERVAL_MS = 60_000;
const MIN_DELAY_MS = 10 * 60 * 1000;
const MAX_DELAY_MS = 15 * 60 * 1000;
const COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_PER_DAY = 8;

const IGNORED_GROUP_JIDS = new Set([
  "120363430157797204@g.us", // 🔑 Portaria
  "120363411995873966@g.us", // ⚠️ Administradores
  "120363431898938695@g.us", // Teste bot
  "120363434611509227@g.us", // TEST DO BOT
]);

const CANAL_OFICIAL_URL = "https://whatsapp.com/channel/0029VbEHUMvFnSz2CnO59y3L";

let activeSocket = null;
let intervalHandle = null;

function getNowBR() {
  const now = new Date();
  const dateKey = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(now);
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  const [h, m] = hourStr.split(":").map(Number);
  return { dateKey, hour: h || 0, minute: m || 0, nowMs: now.getTime() };
}

function isHorarioPermitidoBR({ hour, minute }) {
  const mins = hour * 60 + minute;
  return mins >= 9 * 60 && mins <= 21 * 60 + 30;
}

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
      return {
        pending: Array.isArray(parsed.pending) ? parsed.pending : [],
        sentByNumber: parsed.sentByNumber && typeof parsed.sentByNumber === "object" ? parsed.sentByNumber : {},
        daily: parsed.daily && typeof parsed.daily === "object" ? parsed.daily : { dateKey: "", count: 0 },
        feedbacks: Array.isArray(parsed.feedbacks) ? parsed.feedbacks : [],
      };
    }
  } catch (err) {
    warningLog(`[ExitFeedback] Falha ao ler estado: ${err.message}`);
  }
  return { pending: [], sentByNumber: {}, daily: { dateKey: "", count: 0 }, feedbacks: [] };
}

function saveData(data) {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    warningLog(`[ExitFeedback] Falha ao salvar estado: ${err.message}`);
  }
}

function isIgnoredGroup(remoteJid, grupoNome = "") {
  if (IGNORED_GROUP_JIDS.has(remoteJid)) return true;
  const norm = String(grupoNome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /portaria|administrador|teste|\btest\b/.test(norm);
}

function extractPhoneTarget(userLid, rawData) {
  let obj = rawData;
  if (typeof rawData === "string" && rawData.startsWith("{")) {
    try {
      obj = JSON.parse(rawData);
    } catch (_) {}
  }

  const candidates = [];
  if (obj && typeof obj === "object") {
    for (const k of ["phoneNumber", "pn", "jid", "id", "lid"]) {
      if (obj[k]) candidates.push(String(obj[k]));
    }
  }
  if (userLid) candidates.push(String(userLid));

  const pnJid = candidates.find((c) => c.endsWith("@s.whatsapp.net"));
  const chosenJid = pnJid || candidates.find((c) => c.includes("@")) || "";
  const digits = onlyNumbers(pnJid || chosenJid);
  return { jid: chosenJid, digits };
}

export function agendarPesquisaSaida({ remoteJid, userLid, data, author, grupoNome = "" }) {
  try {
    if (!remoteJid || !remoteJid.endsWith("@g.us")) return false;
    if (isIgnoredGroup(remoteJid, grupoNome)) return false;

    const { jid, digits } = extractPhoneTarget(userLid, data);
    if (!jid || !digits) return false;

    // Ignora dono/bot
    const ownerDigits = onlyNumbers(OWNER_LID);
    if (
      jid === OWNER_LID ||
      jid.includes("160602467102822") ||
      (ownerDigits && digits === ownerDigits)
    ) {
      return false;
    }

    // Só saída voluntária: se houver author diferente do próprio usuário, foi remoção por ADM/bot
    const authorDigits = onlyNumbers(author);
    if (authorDigits && authorDigits !== digits) {
      return false;
    }

    // Ignora quem está na blacklist
    const bannedNums = new Set(loadBlacklist().map((item) => item.num));
    if (bannedNums.has(digits)) return false;

    const store = loadData();
    const nowMs = Date.now();

    // Cooldown global de 30 dias por pessoa (mesmo se sair de vários grupos)
    const prev = store.sentByNumber[digits];
    if (prev?.lastSentAt && nowMs - Number(prev.lastSentAt) < COOLDOWN_MS) {
      return false;
    }

    // Já está na fila pendente
    if (store.pending.some((p) => p.digits === digits)) {
      return false;
    }

    // Guarda também os dígitos alternativos (LID/telefone) para conferir depois
    // se a pessoa ainda está em algum outro grupo da comunidade
    const altDigits = [
      ...new Set(
        [userLid, data?.lid, data?.id, data?.jid, data?.pn, data?.phoneNumber]
          .map((v) => onlyNumbers(typeof v === "string" ? v : ""))
          .filter((d) => d && d !== digits)
      ),
    ];

    const delayMs = MIN_DELAY_MS + Math.floor(Math.random() * (MAX_DELAY_MS - MIN_DELAY_MS));
    store.pending.push({
      jid,
      digits,
      altDigits,
      groupJid: remoteJid,
      groupName: grupoNome || "Club Casalzaum",
      scheduledAt: nowMs + delayMs,
      createdAt: nowMs,
    });
    store.pending = store.pending.slice(-100);
    saveData(store);
    infoLog(`[ExitFeedback] Pesquisa de saída agendada para ${digits} (${grupoNome || remoteJid}) em ${Math.round(delayMs / 60000)} min.`);
    return true;
  } catch (err) {
    warningLog(`[ExitFeedback] Erro ao agendar pesquisa: ${err.message}`);
    return false;
  }
}

async function processarFilaSaida() {
  const liveSocket = getActiveSocket() || activeSocket;
  if (!liveSocket?.user) return;

  const br = getNowBR();
  if (!isHorarioPermitidoBR(br)) return;

  const store = loadData();
  if (store.daily.dateKey !== br.dateKey) {
    store.daily = { dateKey: br.dateKey, count: 0 };
  }
  if (store.daily.count >= MAX_PER_DAY) return;

  const idx = store.pending.findIndex((item) => item.scheduledAt <= br.nowMs);
  if (idx === -1) return;

  const item = store.pending.splice(idx, 1)[0];

  // Revalida cooldown caso tenha sido disparado por outro caminho
  const prev = store.sentByNumber[item.digits];
  if (prev?.lastSentAt && br.nowMs - Number(prev.lastSentAt) < COOLDOWN_MS) {
    saveData(store);
    return;
  }

  // Só envia se a pessoa saiu de TODOS os grupos da comunidade.
  // Se ainda estiver em algum grupo oficial, cancela sem gastar cooldown/cota:
  // quando ela sair do último grupo, um novo evento agenda a pesquisa.
  let aindaNaComunidade = null;
  try {
    aindaNaComunidade = await pessoaAindaEmGrupoOficial(
      liveSocket,
      [item.digits, onlyNumbers(item.jid), ...(item.altDigits || [])],
      { ignorarGrupoJids: IGNORED_GROUP_JIDS }
    );
  } catch (err) {
    const tentativas = Number(item.tentativasVerificacao || 0) + 1;
    if (tentativas <= 8) {
      item.tentativasVerificacao = tentativas;
      item.scheduledAt = br.nowMs + 15 * 60 * 1000;
      store.pending.push(item);
      warningLog(`[ExitFeedback] Não consegui verificar se ${item.digits} ainda está na comunidade (${err.message}); reagendado (tentativa ${tentativas}/8).`);
    } else {
      warningLog(`[ExitFeedback] Pesquisa descartada para ${item.digits}: verificação de comunidade falhou 8 vezes (${err.message}).`);
    }
    saveData(store);
    return;
  }
  if (aindaNaComunidade) {
    infoLog(`[ExitFeedback] Pesquisa cancelada para ${item.digits}: ainda está no grupo "${aindaNaComunidade.grupoNome}". Só envia se sair de todos os grupos da comunidade.`);
    saveData(store);
    return;
  }

  const texto =
    `Oi! Vi que você saiu do *${item.groupName}*. Tudo bem por aí? 😊\n\n` +
    `Se quiser contar rapidinho se houve algum incômodo ou se foi só pelo volume de mensagens, ajuda muito a gente a melhorar o Club.\n\n` +
    `E se foi só pelas notificações, temos o Canal oficial silencioso (só notícias 8h e avisos, zero chat): ${CANAL_OFICIAL_URL}\n\n` +
    `Sem compromisso nenhum — valeu por ter passado por aqui! 🤝`;

  try {
    await liveSocket.sendMessage(item.jid, { text: texto });
    store.sentByNumber[item.digits] = {
      jid: item.jid,
      lastSentAt: br.nowMs,
      lastGroupName: item.groupName,
      awaitingReplyUntil: br.nowMs + REPLY_WINDOW_MS,
    };
    store.daily.count += 1;
    saveData(store);
    infoLog(`[ExitFeedback] Pesquisa discreta enviada para ${item.digits} (${item.groupName}).`);
  } catch (err) {
    warningLog(`[ExitFeedback] Falha ao enviar para ${item.jid}: ${err.message}`);
    saveData(store);
  }
}

export async function handleExitFeedbackReply(socket, webMessage, text) {
  try {
    const cleanText = String(text || "").trim();
    if (!cleanText || webMessage?.key?.fromMe) return false;

    const remoteJid = webMessage?.key?.remoteJid || "";
    if (!remoteJid || remoteJid.endsWith("@g.us")) return false;

    const digits = onlyNumbers(remoteJid);
    if (!digits) return false;

    const store = loadData();
    const record = store.sentByNumber[digits];
    const nowMs = Date.now();
    if (!record || !record.awaitingReplyUntil || nowMs > Number(record.awaitingReplyUntil)) {
      return false;
    }

    const pushName = webMessage?.pushName || digits;
    const entry = {
      at: new Date(nowMs).toISOString(),
      digits,
      jid: remoteJid,
      name: pushName,
      groupName: record.lastGroupName || "Club Casalzaum",
      text: cleanText.slice(0, 1000),
    };

    store.feedbacks.push(entry);
    store.feedbacks = store.feedbacks.slice(-300);
    record.awaitingReplyUntil = 0;
    saveData(store);

    await socket.sendMessage(remoteJid, {
      text: "Muito obrigado pelo retorno! 🙏 Anotamos aqui com carinho pra melhorar cada vez mais o Club. As portas ficam sempre abertas quando quiser voltar! 😊",
    });

    const ownerTarget = OWNER_LID || "";
    if (ownerTarget) {
      await socket.sendMessage(ownerTarget, {
        text:
          `📝 *FEEDBACK DE SAÍDA DE GRUPO*\n\n` +
          `👤 *Membro:* ${pushName} (${digits})\n` +
          `📌 *Grupo:* ${entry.groupName}\n` +
          `💬 *Motivo:* "${entry.text}"`,
      }).catch(() => {});
    }

    infoLog(`[ExitFeedback] Feedback registrado de ${digits}: "${entry.text.slice(0, 80)}"`);
    return true;
  } catch (err) {
    errorLog(`[ExitFeedback] Erro ao capturar resposta: ${err.message}`);
    return false;
  }
}

export function iniciarPesquisaSaida(socket) {
  activeSocket = socket;
  if (intervalHandle) return;

  intervalHandle = setInterval(() => {
    processarFilaSaida().catch((err) => {
      errorLog(`[ExitFeedback] Erro no ciclo automático: ${err.message}`);
    });
  }, CHECK_INTERVAL_MS);

  if (typeof intervalHandle.unref === "function") {
    intervalHandle.unref();
  }
  infoLog("[ExitFeedback] Pesquisa discreta de saída ativada (delay 10-15 min, janela 09h-21h30, cooldown 30d, máx 8/dia, só se sair de todos os grupos da comunidade).");
}
