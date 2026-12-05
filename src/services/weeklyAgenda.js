import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getActiveSocket } from "../connection.js";
import { PREFIX } from "../config.js";
import { lerAtividadeMembros } from "./groupActivityTracker.js";
import { getWeeklyQuizRanking } from "./quizRanking.js";
import { onlyNumbers } from "../utils/index.js";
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
      `👉 _Confira o cardápio oficial com \`${PREFIX}vip\` ou \`${PREFIX}acervo\`!_`,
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
      `Bora esquentar o grupo agora? Puxe um \`${PREFIX}eununca\`, \`${PREFIX}faria\` ou \`${PREFIX}vod\` aqui no chat e quero ver quem tem coragem de responder!\n\n` +
      "🎟️ _Fique de olho nos cupons e ofertas parceiras da semana!_",
  },
  0: {
    key: "domingo",
    envKey: "AGENDA_DOMINGO_JID",
    time: "18:00",
    title: "🔥 *DOMINGO DE RESENHA & JOGOS DO CLUB*",
    message:
      "Domingão de resenha leve antes da semana começar! 🍻✨\n\n" +
      `Como foi o fim de semana de vocês? Bora fechar o domingo jogando \`${PREFIX}voceprefere\`, \`${PREFIX}roleta\` ou \`${PREFIX}fetiche\` aqui no grupo!\n\n` +
      "💬 _Quem tá online agora manda um 🔥!_",
  },
};

const DINAMICA_HOT_BY_DAY = {
  1: {
    key: "segunda-hot",
    title: "🔥 *DINÂMICA DA SEMANA — SEGUNDA DOS PEITOS* 🔥",
    message:
      "Começando a semana pegando fogo no *Club Casalzaum*! 😛🔥\n\n" +
      "📸 *Desafio de hoje:* Enviem uma foto bem gostosa do decote ou dos peitos aqui no grupo!\n\n" +
      "⚠️ _Lembrete de ouro: fotos íntimas/explícitas sempre em **Visualização Única (1x)** para proteger o grupo!_ 🔒✨",
  },
  2: {
    key: "terca-hot",
    title: "♂️ *DINÂMICA DA SEMANA — TERÇA DOS HOMENS* 🍆",
    message:
      "Hoje a vez é dos homens brilharem no *Club Casalzaum*! 🔥😈\n\n" +
      "📸 *Desafio de hoje:* Enviem fotos do pau 🍆 em **Visualização Única (1x)**!\n\n" +
      "⚠️ _Atenção: sempre em Visualização Única (1x) para manter o grupo seguro!_ 🔒",
  },
  3: {
    key: "quarta-hot",
    title: "🍑 *DINÂMICA DA SEMANA — QUARTA DOS BUMBUNS* 🌝",
    message:
      "Meio de semana merece aquela visão privilegiada no *Club Casalzaum*! 🍑🔥\n\n" +
      "📸 *Desafio de hoje:* Enviem a melhor foto que tiverem do rabão de vocês!\n\n" +
      "⚠️ _Mídias mais ousadas sempre em **Visualização Única (1x)**!_ 🔒✨",
  },
  4: {
    key: "quinta-hot",
    title: "🤫 *DINÂMICA DA SEMANA — QUINTA DO MISTÉRIO* 🫣",
    message:
      "Clima de mistério e sedução no *Club Casalzaum*! 🤫🔥\n\n" +
      "📸 *Desafio de hoje:* Enviem sua apresentação com foto bem provocante *sem mostrar o rosto*! 🫣\n\n" +
      "💬 _Quero ver a galera tentando adivinhar quem é quem!_ 👀✨",
  },
  5: {
    key: "sexta-hot",
    title: "🫦 *DINÂMICA DA SEMANA — SEXTA DO METE METE* 🔞",
    message:
      "Sextou com putaria liberada no *Club Casalzaum*! 🫦🔞\n\n" +
      "🎥 *Desafio de hoje:* Enviem vídeos ou fotos transando em **Visualização Única (1x)** (ou prévias no nosso VIP/Telegram)!\n\n" +
      "⚠️ _Obrigatório usar **Visualização Única (1x)** em conteúdo explícito no WhatsApp!_ 🔒🔥",
  },
  6: {
    key: "sabado-hot",
    title: "🆓 *DINÂMICA DA SEMANA — SÁBADO LIVRE* 🍆🍑",
    message:
      "Sabadão totalmente liberado no *Club Casalzaum*! 😈🥂\n\n" +
      "📸 *Desafio de hoje:* Enviem fotos ou vídeos gostosos da forma que desejarem! 🍆🍑\n\n" +
      "⚠️ _Conteúdo explícito sempre em **Visualização Única (1x)**!_ 🔒✨",
  },
  0: {
    key: "domingo-hot",
    title: "🥵 *DINÂMICA DA SEMANA — DOMINGO DO DESEJO* ❤️‍🔥",
    message:
      "Fechando a semana com tesão lá no alto no *Club Casalzaum*! 🥵❤️‍🔥\n\n" +
      "📸 *Desafio de hoje:* Enviem a foto de uma parte do corpo de vocês que vocês queriam que fosse usada por algum participante do grupo — *precisa marcar o @participante*! 🔥\n\n" +
      "⚠️ _Fotos íntimas sempre em **Visualização Única (1x)**!_ 🔒",
  },
};

async function getGroupMentions(liveSocket, groupJid) {
  if (!groupJid || !groupJid.endsWith("@g.us")) return [];
  try {
    const meta = await liveSocket.groupMetadata(groupJid);
    return (meta?.participants || []).map((p) => p.id).filter(Boolean);
  } catch {
    return [];
  }
}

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
      const state = loadState();
      const liveSocket = getActiveSocket() || socket;
      if (!liveSocket?.user) return;

      // 1. Agenda semanal clássica (mantida intacta, agora marcando @todos)
      const agenda = AGENDA_BY_DAY[dayOfWeek];
      if (agenda && timeStr >= agenda.time && state.lastSentDate !== dateKey) {
        const targetJid = process.env[agenda.envKey] || getFallbackGroupJid();
        if (targetJid) {
          const mentions = await getGroupMentions(liveSocket, targetJid);
          const text = `${agenda.title}\n\n${agenda.message}\n\n📢 @todos`;
          await liveSocket.sendMessage(targetJid, { text, mentions });
          infoLog(`WeeklyAgenda: mensagem de ${agenda.key} enviada para ${targetJid} (${mentions.length} marcados)`);

          const avisosJid = (process.env.AGENDA_AVISOS_JID || "").trim();
          if (avisosJid && avisosJid.endsWith("@g.us") && avisosJid !== targetJid) {
            const avisoMentions = await getGroupMentions(liveSocket, avisosJid);
            const avisoText =
              `📢 *HOJE NO CLUB CASALZAUM:*\n\n` +
              `${agenda.title}\n\n` +
              `👉 *A dinâmica de hoje já começou no grupo temático! Corre lá pra participar!* 🔥🥂\n\n📢 @todos`;
            await liveSocket.sendMessage(avisosJid, { text: avisoText, mentions: avisoMentions });
            infoLog(`WeeklyAgenda: chamado de ${agenda.key} enviado para Grupo de Avisos (${avisosJid})`);
          }

          state.lastSentDate = dateKey;
          state.lastDayKey = agenda.key;
          state.sentAt = new Date().toISOString();
          saveState(state);
        }
      }

      // 2. Dinâmica da Semana +18 (diária às 21:00 BRT ou DINAMICA_HOT_TIME, marcando @todos)
      const hotTime = process.env.DINAMICA_HOT_TIME || "21:00";
      const dinamicaHot = DINAMICA_HOT_BY_DAY[dayOfWeek];
      if (dinamicaHot && timeStr >= hotTime && state.lastHotSentDate !== dateKey) {
        const hotTargetJid = process.env.DINAMICA_HOT_JID || getFallbackGroupJid();
        if (hotTargetJid) {
          const mentions = await getGroupMentions(liveSocket, hotTargetJid);
          const hotText = `${dinamicaHot.title}\n\n${dinamicaHot.message}\n\n📢 @todos`;
          await liveSocket.sendMessage(hotTargetJid, { text: hotText, mentions });
          infoLog(`WeeklyAgenda: dinâmica hot (${dinamicaHot.key}) enviada para ${hotTargetJid} (${mentions.length} marcados)`);

          state.lastHotSentDate = dateKey;
          state.lastHotKey = dinamicaHot.key;
          state.hotSentAt = new Date().toISOString();
          saveState(state);
        }
      }

      // 3. Ranking Automático de Domingo (20:00 BRT): Top 5 Ativos + Top 5 Quiz
      const rankTime = process.env.SUNDAY_RANK_TIME || "20:00";
      if (dayOfWeek === 0 && timeStr >= rankTime && state.lastSundayRankDate !== dateKey) {
        const rankTargetJid = process.env.SUNDAY_RANK_JID || getFallbackGroupJid();
        if (rankTargetJid && rankTargetJid.endsWith("@g.us")) {
          const meta = await liveSocket.groupMetadata(rankTargetJid).catch(() => null);
          const participantByDigits = new Map();
          for (const p of meta?.participants || []) {
            const digits = onlyNumbers(p.id);
            if (digits) participantByDigits.set(digits, p.id);
          }

          const atividade = lerAtividadeMembros();
          const topAtivos = Object.values(atividade)
            .filter((reg) => reg && reg.mensagensSemana > 0 && participantByDigits.has(reg.fone))
            .sort((a, b) => (b.mensagensSemana || 0) - (a.mensagensSemana || 0))
            .slice(0, 5);

          const topQuiz = getWeeklyQuizRanking(rankTargetJid, 5);
          const medals = ["🥇", "🥈", "🥉"];
          const mentions = [];
          const blocos = [];

          if (topAtivos.length > 0) {
            const linhasAtivos = topAtivos.map((reg, i) => {
              const jid = participantByDigits.get(reg.fone);
              if (jid && !mentions.includes(jid)) mentions.push(jid);
              return `${medals[i] || `${i + 1}º`} @${jid.split("@")[0]} — *${reg.mensagensSemana}* msgs`;
            });
            blocos.push(`💬 *TOP ${topAtivos.length} MAIS ATIVOS DA SEMANA:*\n${linhasAtivos.join("\n")}`);
          }

          if (topQuiz.length > 0) {
            const linhasQuiz = topQuiz.map((entry, i) => {
              if (entry.userJid && !mentions.includes(entry.userJid)) mentions.push(entry.userJid);
              const label = entry.userJid ? `@${entry.userJid.split("@")[0]}` : (entry.pushName || "Membro");
              return `${medals[i] || `${i + 1}º`} ${label} — *${entry.points}* pt(s)`;
            });
            blocos.push(`🧠 *TOP ${topQuiz.length} QUIZ DA SEMANA:*\n${linhasQuiz.join("\n")}`);
          }

          if (blocos.length > 0) {
            const allGroupMentions = await getGroupMentions(liveSocket, rankTargetJid);
            const mergedMentions = Array.from(new Set([...mentions, ...allGroupMentions]));
            const rankText =
              `🏆 *FECHAMENTO DA SEMANA — CLUB CASALZAUM* 🔥\n\n` +
              `${blocos.join("\n\n")}\n\n` +
              `👏 _Parabéns aos destaques da semana! Use *${PREFIX}perfil* para ver sua patente._`;
            await liveSocket.sendMessage(rankTargetJid, { text: rankText, mentions: mergedMentions });
            infoLog(`WeeklyAgenda: ranking automático de domingo enviado para ${rankTargetJid} (${mergedMentions.length} marcados)`);
          }

          state.lastSundayRankDate = dateKey;
          saveState(state);
        }
      }

      // 4. Sexta e Sábado às 22:00 BRT: Vitrine Relâmpago + Jogos da Madrugada
      const nightTime = process.env.WEEKEND_NIGHT_TIME || "22:00";
      if ((dayOfWeek === 5 || dayOfWeek === 6) && timeStr >= nightTime && state.lastWeekendNightDate !== dateKey) {
        const nightTargetJid = process.env.WEEKEND_NIGHT_JID || getFallbackGroupJid();
        if (nightTargetJid) {
          const nightMentions = await getGroupMentions(liveSocket, nightTargetJid);
          const nightText =
            `🌙 *MADRUGADA DO CLUB LIBERADA — VITRINE & JOGOS!* 🔥🥂\n\n` +
            `✨ *Criadores:* A *Vitrine Relâmpago* está aberta! Mandem seu teaser com:\n` +
            `👉 *${PREFIX}vitrine [sua frase provocante / @]*\n\n` +
            `🎲 *Bora movimentar o chat agora?*\n` +
            `• *${PREFIX}quemtem hot* (Enquete no grupo)\n` +
            `• *${PREFIX}batebola @membro* (5 perguntas X ou Y)\n` +
            `• *${PREFIX}termo hot* ou *${PREFIX}stop hot*\n` +
            `• *${PREFIX}matchcollab* (Sorteia dupla + enquete de parceria)\n\n📢 @todos`;
          await liveSocket.sendMessage(nightTargetJid, { text: nightText, mentions: nightMentions });
          infoLog(`WeeklyAgenda: chamada de madrugada (vitrine/jogos) enviada para ${nightTargetJid} (${nightMentions.length} marcados)`);

          state.lastWeekendNightDate = dateKey;
          saveState(state);
        }
      }
    } catch (err) {
      errorLog(`WeeklyAgenda: falha ao enviar dinâmica do dia: ${err.message}`);
    } finally {
      isSending = false;
    }
  };

  setTimeout(runCheck, 15_000);
  setInterval(runCheck, 30_000);
}
