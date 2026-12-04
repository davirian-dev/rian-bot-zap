import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getActiveSocket } from "../connection.js";
import { errorLog, infoLog, warningLog } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.resolve(__dirname, "../../database/weekly-agenda-state.json");

const AGENDA_BY_DAY = {
  1: {
    key: "segunda",
    envKey: "AGENDA_SEGUNDA_JID",
    time: "18:00",
    title: "☕ *SEGUNDA DE BOAS-VINDAS & NETWORKING*",
    message:
      "Semana começando no *Club Casalzaum*! 👋🔥\n\n" +
      "Quem chegou agora pela triagem, já se apresenta aí: *de onde você é (Salvador, RMS ou outro estado) e o que busca no meio liberal?*\n\n" +
      "💬 _Veteranos, bora dar as boas-vindas e puxar resenha!_",
  },
  2: {
    key: "terca",
    envKey: "AGENDA_TERCA_JID",
    time: "18:00",
    title: "💬 *TERÇA DO CONTO ERÓTICO*",
    message:
      "Hoje é dia de soltar a imaginação! 😈✨\n\n" +
      "Qual foi a experiência real mais marcante (ou fantasia que você ainda quer viver)? Pode mandar em texto ou áudio!\n\n" +
      "🔥 _Reage com 🔥 quem vai acompanhar os relatos de hoje!_",
  },
  3: {
    key: "quarta",
    envKey: "AGENDA_QUARTA_JID",
    time: "18:00",
    title: "🍷 *QUARTA — NOITE 40+ LIBERAL*",
    message:
      "Espaço aberto para diálogo maduro, respeito e troca de experiências reais! 🥂\n\n" +
      "*Pergunta da noite:* O que você considera indispensável para manter a chama acesa e a confiança em um relacionamento liberal duradouro?\n\n" +
      "💬 _Compartilhe sua visão aqui no grupo!_",
  },
  4: {
    key: "quinta",
    envKey: "AGENDA_QUINTA_JID",
    time: "18:00",
    title: "👑 *QUINTA DAS CRIADORAS*",
    message:
      "Dia de dar destaque para as nossas criadoras parceiras e conteúdos VIP! 💎🔥\n\n" +
      "Criadoras de plantão: podem divulgar suas prévias e responder perguntas da galera! Membros: qual estilo de conteúdo vocês mais curtem?\n\n" +
      "👉 _Confira o cardápio oficial com `/vip` ou `/acervo`!_",
  },
  5: {
    key: "sexta",
    envKey: "AGENDA_SEXTA_JID",
    time: "16:30",
    title: "🎭 *SEXTA DO ESQUENTA & BALADAS (SALVADOR E REGIÃO)*",
    message:
      "Sextou no *Club Casalzaum*! 🥂🔥\n\n" +
      "Quem vai sair hoje ou neste fim de semana em Salvador/BA? Bora trocar dicas de casas liberais, suítes, festas e combinar camarotes!\n\n" +
      "🔥 _Reage com 🔥 quem tá pronto(a) pro rolê!_",
  },
  6: {
    key: "sabado",
    envKey: "AGENDA_SABADO_JID",
    time: "18:00",
    title: "🔥 *SÁBADO LIVRE, BENEFÍCIOS & JOGOS*",
    message:
      "Sabadão chegou! Hoje é dia de aproveitar os benefícios do clube e animar a resenha! 😈🥂\n\n" +
      "Bora esquentar o grupo agora? Puxe um `/eununca`, `/faria` ou `/vod` aqui no chat e quero ver quem tem coragem de responder!\n\n" +
      "🎟️ _Fique de olho nos cupons e ofertas parceiras da semana!_",
  },
  0: {
    key: "domingo",
    envKey: "AGENDA_DOMINGO_JID",
    time: "18:00",
    title: "🔥 *DOMINGO DE RESENHA & JOGOS DO CLUB*",
    message:
      "Domingão de resenha leve antes da semana começar! 🍻✨\n\n" +
      "Como foi o fim de semana de vocês? Bora fechar o domingo jogando `/voceprefere`, `/roleta` ou `/fetiche` aqui no grupo!\n\n" +
      "💬 _Quem tá online agora manda um 🔥!_",
  },
};

function getNowBR() {
  const now = new Date();
  const dateKey = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(now);
  const timeStr = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  const weekdayName = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
  }).format(now);
  const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { dateKey, timeStr, dayOfWeek: dayMap[weekdayName] ?? now.getDay() };
}

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, "utf-8"));
    }
  } catch {
    // ignore
  }
  return { lastSentDate: null };
}

function saveState(state) {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (err) {
    warningLog(`WeeklyAgenda: falha ao salvar estado: ${err.message}`);
  }
}

function getFallbackGroupJid() {
  const raw = process.env.DAILY_DIGEST_JIDS || process.env.CLUB_CASALZAUM_GROUP_JID || "";
  return raw
    .split(",")
    .map((j) => j.trim())
    .find((j) => j.endsWith("@g.us")) || null;
}

let agendaStarted = false;

export function startWeeklyAgenda(socket) {
  if (agendaStarted) return;
  agendaStarted = true;

  infoLog("WeeklyAgenda: dinâmica semanal ativada (Seg–Dom, Sexta às 16:30 e demais dias às 18:00 BRT).");

  let isSending = false;

  const runCheck = async () => {
    if (isSending) return;
    isSending = true;
    try {
      const { dateKey, timeStr, dayOfWeek } = getNowBR();
      const agenda = AGENDA_BY_DAY[dayOfWeek];
      if (!agenda || timeStr < agenda.time) return;

      const state = loadState();
      if (state.lastSentDate === dateKey) return;

      const targetJid = process.env[agenda.envKey] || getFallbackGroupJid();
      if (!targetJid) return;

      const liveSocket = getActiveSocket() || socket;
      if (!liveSocket?.user) return;

      const text = `${agenda.title}\n\n${agenda.message}`;
      await liveSocket.sendMessage(targetJid, { text });
      infoLog(`WeeklyAgenda: mensagem de ${agenda.key} enviada para ${targetJid}`);

      const avisosJid = (process.env.AGENDA_AVISOS_JID || "").trim();
      if (avisosJid && avisosJid.endsWith("@g.us") && avisosJid !== targetJid) {
        const avisoText =
          `📢 *HOJE NO CLUB CASALZAUM:*\n\n` +
          `${agenda.title}\n\n` +
          `👉 *A dinâmica de hoje já começou no grupo temático! Corre lá pra participar!* 🔥🥂`;
        await liveSocket.sendMessage(avisosJid, { text: avisoText });
        infoLog(`WeeklyAgenda: chamado de ${agenda.key} enviado para Grupo de Avisos (${avisosJid})`);
      }

      saveState({ lastSentDate: dateKey, lastDayKey: agenda.key, sentAt: new Date().toISOString() });
    } catch (err) {
      errorLog(`WeeklyAgenda: falha ao enviar dinâmica do dia: ${err.message}`);
    } finally {
      isSending = false;
    }
  };

  setTimeout(runCheck, 15_000);
  setInterval(runCheck, 30_000);
}
