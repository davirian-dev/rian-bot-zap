import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getActiveSocket } from "../connection.js";
import { PREFIX } from "../config.js";
import { lerAtividadeMembros } from "./groupActivityTracker.js";
import { getWeeklyQuizRanking } from "./quizRanking.js";
import { onlyNumbers } from "../utils/index.js";
import { errorLog, infoLog, warningLog } from "../utils/logger.js";
import { pickNextNichePoll } from "./nichePolls.js";
import { isOptedOutFromGames } from "./gameOptOut.js";
import { lerContatosGrupos } from "./groupMembersSaver.js";
import { loadWeeklyOffers, sendOffersDropToGroup } from "../commands/admin/oferta.js";
import { isShopeeAffiliateConfigured, sendShopeeOffersToGroup } from "./shopeeAffiliate.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.resolve(__dirname, "../../database/weekly-agenda-state.json");
const EVENTO_SALVADOR_FILE = path.resolve(__dirname, "../../database/evento-salvador.json");

const DEFAULT_GROUP_JIDS = {
  geral: "120363431011611307@g.us",
  contos: "120363413761989677@g.us",
  liberal40: "120363433159833176@g.us",
  criadores: "120363414212554664@g.us",
  salvador: "120363430589324185@g.us",
  festas: "120363411572682861@g.us",
  casaisSolteiras: "120363411525326617@g.us",
  casadasSolteiras: "120363428541092914@g.us",
  ofertas: "120363412978423182@g.us",
};

const QUEM_TEM_SEXTA_HOT = [
  "Quem tem mais chances de topar um rolê liberal de última hora hoje à noite?",
  "Quem tem mais chances de mandar foto em visualização única no grupo errado?",
  "Quem tem mais chances de puxar um ménage no primeiro encontro?",
  "Quem tem mais chances de transformar um jantar tranquilo em 4 horas de motel?",
  "Quem tem mais chances de mandar a cantada mais ousada no privado de alguém daqui?",
  "Quem tem mais chances de sugerir uma troca de casais no meio da festa?",
  "Quem tem mais chances de perder a linha depois de dois shots de tequila?",
  "Quem tem mais chances de fazer cara de anjo no grupo e ser o(a) mais safado(a) no off?",
  "Quem tem mais chances de dar match com alguém do próprio grupo no off?",
  "Quem tem mais chances de estender o pernoite no motel porque o clima não esfriou?",
];

function lerEventoSalvadorBloco() {
  try {
    if (!fs.existsSync(EVENTO_SALVADOR_FILE)) return "";
    const ev = JSON.parse(fs.readFileSync(EVENTO_SALVADOR_FILE, "utf-8"));
    const titulo = String(ev?.titulo || ev?.nome || ev?.title || "").trim();
    if (!titulo) return "";
    const detalhes = [ev?.data, ev?.local, ev?.descricao].filter(Boolean).join(" • ");
    return `\n\n📍 *DESTAQUE DO FDS EM SALVADOR:*\n*${titulo}*${detalhes ? `\n_${detalhes}_` : ""}`;
  } catch {
    return "";
  }
}

// Enquetes de nicho (sem @todos) distribuídas pelos grupos ativos.
const NICHE_POLL_SCHEDULE = [
  { key: "geral-tarde", envKey: "POLL_GERAL_JID", defaultJid: DEFAULT_GROUP_JIDS.geral, days: [1, 6], time: "15:00", pool: "geral" },
  { key: "geral-quarta-dilema", envKey: "POLL_GERAL_JID", defaultJid: DEFAULT_GROUP_JIDS.geral, days: [3], time: "15:00", pool: "dilemas" },
  { key: "casais-noite", envKey: "POLL_CASAIS_JID", defaultJid: DEFAULT_GROUP_JIDS.casaisSolteiras, days: [2, 5], time: "19:00", pool: "casais" },
  { key: "feminino-noite", envKey: "POLL_FEMININO_JID", defaultJid: DEFAULT_GROUP_JIDS.casadasSolteiras, days: [3, 6], time: "19:00", pool: "feminino" },
  { key: "contos-quinta", envKey: "POLL_CONTOS_JID", defaultJid: DEFAULT_GROUP_JIDS.contos, days: [4], time: "19:00", pool: "contos" },
  { key: "maduro-domingo", envKey: "POLL_40PLUS_JID", defaultJid: DEFAULT_GROUP_JIDS.liberal40, days: [0], time: "16:00", pool: "maduro" },
  { key: "criadores-segunda", envKey: "POLL_CRIADORES_JID", defaultJid: DEFAULT_GROUP_JIDS.criadores, days: [1], time: "16:00", pool: "criadores" },
];

const AGENDA_BY_DAY = {
  1: {
    key: "segunda",
    envKey: "AGENDA_SEGUNDA_JID",
    time: "18:00",
    title: "☕ *SEGUNDA DE BOAS-VINDAS & FICHA RÁPIDA*",
    message:
      "Semana começando no *Club Casalzaum*! 👋🔥\n\n" +
      "Novatos (e veteranos que quiserem se reapresentar), mandem a *Ficha Rápida de 3 linhas* aí:\n" +
      "📍 *Cidade/Estado:*\n" +
      "🥂 *Perfil:* (Casal / Solteira / Solteiro / Criador(a))\n" +
      "🔥 *1 fetiche ou o que busca no Club:*\n\n" +
      "💬 _Veteranos, bora dar as boas-vindas e puxar resenha!_",
  },
  2: {
    key: "terca",
    envKey: "AGENDA_TERCA_JID",
    time: "18:00",
    title: "🤫 *TERÇA DAS CONFISSÕES ANÔNIMAS & ÁUDIOS*",
    message:
      "Hoje é dia de soltar a imaginação no sigilo! 😈🎙️\n\n" +
      `💌 *Confissão 100% Anônima:* mande \`${PREFIX}confissao seu relato ou fantasia\` no **PV do bot** e eu publico aqui no Geral **sem revelar quem mandou**!\n\n` +
      "🎙️ *Desafio relâmpago:* quem tem coragem de mandar um áudio de 10s contando uma fantasia?",
  },
  3: {
    key: "quarta",
    envKey: "AGENDA_QUARTA_JID",
    defaultJids: [DEFAULT_GROUP_JIDS.liberal40],
    time: "18:00",
    title: "🍷 *QUARTA — NOITE 40+ LIBERAL*",
    message:
      "Espaço aberto para diálogo maduro, respeito e troca de experiências reais! 🥂\n\n" +
      "*Pergunta da noite:* O que você considera indispensável para manter a chama acesa e a confiança em um relacionamento liberal duradouro?\n\n" +
      "💬 _Vote na enquete abaixo e compartilhe sua visão!_",
    poll: {
      name: "🍷 O que mais mantém a chama acesa no meio liberal?",
      values: [
        "💬 Diálogo e limites claros",
        "🔥 Fantasias novas a dois",
        "🥂 Sair pra festas / casas liberais",
        "📱 Interagir e provocar no grupo",
      ],
    },
  },
  4: {
    key: "quinta",
    envKey: "AGENDA_QUINTA_JID",
    defaultJids: [DEFAULT_GROUP_JIDS.criadores],
    time: "18:00",
    title: "👑 *QUINTA DAS CRIADORAS & VITRINE ABERTA*",
    message:
      "Dia de dar destaque para as nossas criadoras parceiras e conteúdos VIP! 💎🔥\n\n" +
      `✨ *Vitrine Relâmpago liberada agora:* criadoras podem mandar seu teaser com \`${PREFIX}vitrine [frase / @]\` e responder perguntas da galera!\n\n` +
      `👉 _Cardápio oficial com \`${PREFIX}vip\` ou \`${PREFIX}acervo\`_\n` +
      "💎 _Prévias e VIP sem censura no Telegram: https://t.me/casalzaumofc_bot_",
  },
  5: {
    key: "sexta",
    envKey: "AGENDA_SEXTA_JID",
    defaultJids: [DEFAULT_GROUP_JIDS.salvador, DEFAULT_GROUP_JIDS.festas],
    time: "16:30",
    title: "🎭 *SEXTA DO ESQUENTA & BALADAS (SALVADOR E REGIÃO)*",
    message:
      "Sextou no *Club Casalzaum*! 🥂🔥\n\n" +
      "Quem vai sair hoje ou neste fim de semana em Salvador/BA? Bora trocar dicas de casas liberais, suítes, festas e combinar camarotes!\n\n" +
      "👇 _Vote na enquete abaixo pra gente ver quem tá no pique!_",
    poll: {
      name: "🥂 Qual a boa deste fim de semana?",
      values: [
        "🎭 Casa liberal / festa",
        "🔥 Encontro privado / motel",
        "📱 On aqui no grupo",
        "😴 Descansando em casa",
      ],
    },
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
    title: "🔥 *DOMINGO DE RESENHA, JOGOS & ESQUENTA DO RANKING*",
    message:
      "Domingão de resenha antes do fechamento da semana! 🍻✨\n\n" +
      "⏰ *Logo mais às 20:00* sai o **Top 5 da Semana** — o 1º lugar vira **👑 Dono(a) do Domingo do Desejo (21h)** e ganha destaque no **Jornal Diário de Domingo**!\n\n" +
      `Vote na enquete abaixo ou puxe \`${PREFIX}voceprefere\`, \`${PREFIX}roleta\` ou \`${PREFIX}fetiche\` pra garantir pontos agora!`,
    poll: {
      name: "🔥 Você prefere no Club Casalzaum:",
      values: [
        "🥂 Encontro combinado com calma",
        "⚡ Rolê liberal de última hora",
        "📸 Provocação em 1x aqui no grupo",
        "🎲 Jogos quentes na madrugada",
      ],
    },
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
      "⚠️ _Obrigatório usar **Visualização Única (1x)** em conteúdo explícito no WhatsApp!_ 🔒🔥\n" +
      "💎 _Quer sem 1x e sem censura? Prévias no VIP: https://t.me/casalzaumofc_bot_",
  },
  6: {
    key: "sabado-hot",
    title: "🆓 *DINÂMICA DA SEMANA — SÁBADO LIVRE* 🍆🍑",
    message:
      "Sabadão totalmente liberado no *Club Casalzaum*! 😈🥂\n\n" +
      "📸 *Desafio de hoje:* Enviem fotos ou vídeos gostosos da forma que desejarem! 🍆🍑\n\n" +
      "⚠️ _Conteúdo explícito sempre em **Visualização Única (1x)**!_ 🔒✨\n" +
      "💎 _Quer sem 1x e sem censura? Prévias no VIP: https://t.me/casalzaumofc_bot_",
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

const WEEKLY_GRID_LINES = [
  { day: 1, label: "🔥 *SEGUNDA DOS PEITOS:* Enviem uma foto bem gostosa do decote ou dos peitos. 😛" },
  { day: 2, label: "♂️ *TERÇA DOS HOMENS:* Enviem fotos do pau em 1x. 🍆" },
  { day: 3, label: "🍑 *QUARTA DOS BUMBUNS:* Enviem a melhor foto do rabão de vocês. 🌝" },
  { day: 4, label: "🤫 *QUINTA DO MISTÉRIO:* Apresentação com foto provocante sem mostrar o rosto. 🫣" },
  { day: 5, label: "🫦 *SEXTA DO METE METE:* Vídeos/fotos transando em 1x. 🔞" },
  { day: 6, label: "🆓 *SÁBADO LIVRE:* Fotos/vídeos gostosos da forma que desejarem. 🍆🍑" },
  { day: 0, label: "🥵 *DOMINGO DO DESEJO:* Foto de uma parte do corpo que queria que fosse usada por alguém do grupo (precisa marcar o @participante). ❤️‍🔥" },
];

export function getWeeklyScheduleText(dayOfWeek = getNowBR().dayOfWeek) {
  const hotTime = process.env.DINAMICA_HOT_TIME || "21:00";
  const todayItem = WEEKLY_GRID_LINES.find((item) => item.day === dayOfWeek);
  const grid = WEEKLY_GRID_LINES.map((item) =>
    item.day === dayOfWeek ? `👉 ${item.label}` : item.label,
  ).join("\n\n");

  return (
    `🔥 *DINÂMICA DA SEMANA — CLUB CASALZAUM* 🔥\n` +
    `_Todos os dias às ${hotTime} BRT_\n\n` +
    `${grid}\n\n` +
    (todayItem ? `📌 *Hoje:* ${todayItem.label.replace(/\*/g, "")}\n\n` : "") +
    `⚠️ _Conteúdo explícito sempre em *Visualização Única (1x)* para manter o grupo seguro!_ 🔒\n` +
    `💡 _Use *${PREFIX}dinamica* sempre que quiser consultar a grade._`
  );
}

async function sendGroupPoll(liveSocket, groupJid, name, values, singleChoice = true) {
  if (!groupJid || !name || !Array.isArray(values) || values.length < 2) return;
  try {
    await liveSocket.sendMessage(groupJid, {
      poll: {
        name,
        selectableCount: singleChoice ? 1 : 0,
        toAnnouncementGroup: true,
        values,
      },
    });
  } catch (err) {
    warningLog(`WeeklyAgenda: falha ao enviar enquete para ${groupJid}: ${err.message}`);
  }
}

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

      // 0. Segunda-feira às 14:00 BRT: Grade Completa da Semana (Seg–Dom, pronta pra fixar, com @todos 1x/semana)
      const gridTime = process.env.WEEKLY_GRID_TIME || "14:00";
      if (dayOfWeek === 1 && timeStr >= gridTime && state.lastWeeklyGridDate !== dateKey) {
        const gridTargetJid = process.env.DINAMICA_HOT_JID || getFallbackGroupJid();
        if (gridTargetJid) {
          const gridMentions = await getGroupMentions(liveSocket, gridTargetJid);
          const gridText = `${getWeeklyScheduleText(dayOfWeek)}\n\n📢 @todos`;
          await liveSocket.sendMessage(gridTargetJid, { text: gridText, mentions: gridMentions });
          infoLog(`WeeklyAgenda: grade completa da semana enviada para ${gridTargetJid} (${gridMentions.length} marcados)`);

          state.lastWeeklyGridDate = dateKey;
          saveState(state);
        }
      }

      // 1. Agenda semanal clássica (esquenta leve às 18:00 / Sex 16:30, roteada pro grupo temático, SEM @todos)
      const agenda = AGENDA_BY_DAY[dayOfWeek];
      if (agenda && timeStr >= agenda.time && state.lastSentDate !== dateKey) {
        const envRaw = (process.env[agenda.envKey] || "").trim();
        const targetJids = envRaw
          ? envRaw.split(",").map((j) => j.trim()).filter((j) => j.endsWith("@g.us"))
          : (Array.isArray(agenda.defaultJids) && agenda.defaultJids.length > 0
              ? agenda.defaultJids
              : [getFallbackGroupJid()].filter(Boolean));

        if (targetJids.length > 0) {
          const eventoExtra = agenda.key === "sexta" ? lerEventoSalvadorBloco() : "";
          const text = `${agenda.title}\n\n${agenda.message}${eventoExtra}`;
          for (const targetJid of targetJids) {
            try {
              await liveSocket.sendMessage(targetJid, { text });
              if (agenda.poll) {
                await sendGroupPoll(liveSocket, targetJid, agenda.poll.name, agenda.poll.values, true);
              }
              infoLog(`WeeklyAgenda: mensagem de ${agenda.key} enviada para ${targetJid} (sem @todos)`);
            } catch (sendErr) {
              warningLog(`WeeklyAgenda: falha ao enviar ${agenda.key} para ${targetJid}: ${sendErr.message}`);
            }
          }

          const avisosJid = (process.env.AGENDA_AVISOS_JID || "").trim();
          if (avisosJid && avisosJid.endsWith("@g.us") && !targetJids.includes(avisosJid)) {
            const avisoText =
              `📢 *HOJE NO CLUB CASALZAUM:*\n\n` +
              `${agenda.title}\n\n` +
              `👉 *A dinâmica de hoje já começou no grupo temático! Corre lá pra participar!* 🔥🥂`;
            await liveSocket.sendMessage(avisosJid, { text: avisoText });
            infoLog(`WeeklyAgenda: chamado de ${agenda.key} enviado para Grupo de Avisos (${avisosJid})`);
          }

          state.lastSentDate = dateKey;
          state.lastDayKey = agenda.key;
          state.sentAt = new Date().toISOString();
          saveState(state);
        }
      }

      // 2. Dinâmica da Semana +18 (pico diário às 21:00 BRT ou DINAMICA_HOT_TIME, COM @todos + enquete nativa)
      const hotTime = process.env.DINAMICA_HOT_TIME || "21:00";
      const dinamicaHot = DINAMICA_HOT_BY_DAY[dayOfWeek];
      if (dinamicaHot && timeStr >= hotTime && state.lastHotSentDate !== dateKey) {
        const hotTargetJid = process.env.DINAMICA_HOT_JID || getFallbackGroupJid();
        if (hotTargetJid) {
          const mentions = await getGroupMentions(liveSocket, hotTargetJid);
          const hotText = `${dinamicaHot.title}\n\n${dinamicaHot.message}\n\n📢 @todos`;
          await liveSocket.sendMessage(hotTargetJid, { text: hotText, mentions });
          await sendGroupPoll(
            liveSocket,
            hotTargetJid,
            "🔥 Vai participar da dinâmica de hoje?",
            ["🔥 Tô dentro (vou mandar 1x)", "😈 Mando mais tarde", "👀 Hoje tô só admirando"],
            true,
          );
          infoLog(`WeeklyAgenda: dinâmica hot (${dinamicaHot.key}) enviada para ${hotTargetJid} (${mentions.length} marcados)`);

          state.lastHotSentDate = dateKey;
          state.lastHotKey = dinamicaHot.key;
          state.hotSentAt = new Date().toISOString();
          saveState(state);
        }
      }

      // 3. Ranking Automático de Domingo (20:00 BRT): Top 5 Ativos + Top 5 Quiz + conexão com Domingo do Desejo (21h)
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
          let top1Label = null;

          if (topAtivos.length > 0) {
            const linhasAtivos = topAtivos.map((reg, i) => {
              const jid = participantByDigits.get(reg.fone);
              if (jid && !mentions.includes(jid)) mentions.push(jid);
              if (i === 0 && jid) top1Label = `@${jid.split("@")[0]}`;
              return `${medals[i] || `${i + 1}º`} @${jid.split("@")[0]} — *${reg.mensagensSemana}* msgs`;
            });
            blocos.push(`💬 *TOP ${topAtivos.length} MAIS ATIVOS DA SEMANA:*\n${linhasAtivos.join("\n")}`);
          }

          if (topQuiz.length > 0) {
            const linhasQuiz = topQuiz.map((entry, i) => {
              if (entry.userJid && !mentions.includes(entry.userJid)) mentions.push(entry.userJid);
              const label = entry.userJid ? `@${entry.userJid.split("@")[0]}` : (entry.pushName || "Membro");
              if (!top1Label && i === 0) top1Label = label;
              return `${medals[i] || `${i + 1}º`} ${label} — *${entry.points}* pt(s)`;
            });
            blocos.push(`🧠 *TOP ${topQuiz.length} QUIZ DA SEMANA:*\n${linhasQuiz.join("\n")}`);
          }

          if (blocos.length > 0) {
            const allGroupMentions = await getGroupMentions(liveSocket, rankTargetJid);
            const mergedMentions = Array.from(new Set([...mentions, ...allGroupMentions]));
            const destaqueTop1 = top1Label
              ? `\n\n👑 *DONO(A) DO DOMINGO DO DESEJO:* ${top1Label} conquistou o 1º lugar, garante destaque no *Jornal Diário de Domingo* e tem o direito de escolher 1 pessoa do grupo pra puxar o desafio das 21h! 🔥`
              : "";
            const rankText =
              `🏆 *FECHAMENTO DA SEMANA — CLUB CASALZAUM* 🔥\n\n` +
              `${blocos.join("\n\n")}` +
              `${destaqueTop1}\n\n` +
              `👏 _Parabéns aos destaques da semana! Use *${PREFIX}perfil* para ver sua patente._`;
            await liveSocket.sendMessage(rankTargetJid, { text: rankText, mentions: mergedMentions });
            infoLog(`WeeklyAgenda: ranking automático de domingo enviado para ${rankTargetJid} (${mergedMentions.length} marcados)`);
          }

          state.lastSundayRankDate = dateKey;
          saveState(state);
        }
      }

      // 4. Sexta e Sábado às 22:00 BRT: Vitrine Relâmpago + Jogos da Madrugada (SEM @todos para não colidir com 21h nem com o Jornal manual)
      const nightTime = process.env.WEEKEND_NIGHT_TIME || "22:00";
      if ((dayOfWeek === 5 || dayOfWeek === 6) && timeStr >= nightTime && state.lastWeekendNightDate !== dateKey) {
        const nightTargetJid = process.env.WEEKEND_NIGHT_JID || getFallbackGroupJid();
        if (nightTargetJid) {
          const nightText =
            `🌙 *MADRUGADA DO CLUB LIBERADA — VITRINE & JOGOS!* 🔥🥂\n\n` +
            `✨ *Criadores:* A *Vitrine Relâmpago* está aberta! Mandem seu teaser com:\n` +
            `👉 *${PREFIX}vitrine [sua frase provocante / @]*\n\n` +
            `🎲 *Bora movimentar o chat agora?*\n` +
            `• *${PREFIX}quemtem hot* (Enquete no grupo)\n` +
            `• *${PREFIX}batebola @membro* (5 perguntas X ou Y)\n` +
            `• *${PREFIX}termo hot* ou *${PREFIX}stop hot*\n` +
            `• *${PREFIX}matchcollab* (Sorteia dupla + enquete de parceria)`;
          await liveSocket.sendMessage(nightTargetJid, { text: nightText });
          infoLog(`WeeklyAgenda: chamada de madrugada (vitrine/jogos) enviada para ${nightTargetJid} (sem @todos)`);

          state.lastWeekendNightDate = dateKey;
          saveState(state);
        }
      }

      // 5. Enquetes rotativas do nicho (múltipla escolha, sem @todos) distribuídas pelos grupos do Club
      const sentPollSlots = Array.isArray(state.sentNichePollSlots) ? state.sentNichePollSlots : [];
      const usedNichePolls = state.usedNichePolls && typeof state.usedNichePolls === "object" ? state.usedNichePolls : {};
      let pollStateDirty = false;

      for (const job of NICHE_POLL_SCHEDULE) {
        if (!job.days.includes(dayOfWeek) || timeStr < job.time) continue;
        const slotKey = `${dateKey}|${job.key}`;
        if (sentPollSlots.includes(slotKey)) continue;

        const targetJid = (process.env[job.envKey] || job.defaultJid || "").trim();
        if (!targetJid || !targetJid.endsWith("@g.us")) continue;

        const usedForGroup = Array.isArray(usedNichePolls[targetJid]) ? usedNichePolls[targetJid] : [];
        const { poll, resetUsed } = pickNextNichePoll(job.pool, usedForGroup);
        if (!poll) continue;

        await sendGroupPoll(liveSocket, targetJid, poll.name, poll.values, Boolean(poll.singleChoice));
        infoLog(`WeeklyAgenda: enquete de nicho (${poll.id}) enviada para ${targetJid} [${job.key}]`);

        sentPollSlots.push(slotKey);
        usedNichePolls[targetJid] = resetUsed ? [poll.id] : [...usedForGroup, poll.id];
        pollStateDirty = true;
      }

      if (pollStateDirty) {
        state.sentNichePollSlots = sentPollSlots.slice(-60);
        state.usedNichePolls = usedNichePolls;
        saveState(state);
      }

      // 6. Quarta 12:00 (prioriza Shopee API) e Sábado 14:00 (prioriza Mercado Livre / catálogo) com fallback mútuo
      const offersWedTime = process.env.OFFERS_WED_TIME || "12:00";
      const offersSatTime = process.env.OFFERS_DROP_TIME || "14:00";
      const isWedDrop = dayOfWeek === 3 && timeStr >= offersWedTime;
      const isSatDrop = dayOfWeek === 6 && timeStr >= offersSatTime;
      if ((isWedDrop || isSatDrop) && state.lastOffersDropDate !== dateKey) {
        const offersTargetJid = (process.env.PROMOCOES_JID || DEFAULT_GROUP_JIDS.ofertas).trim();
        if (offersTargetJid && offersTargetJid.endsWith("@g.us")) {
          const shopeeReady = isShopeeAffiliateConfigured();
          const hasCatalogOffers = loadWeeklyOffers().length > 0;
          const preferShopee = shopeeReady && (isWedDrop || !hasCatalogOffers);
          let sent = 0;

          if (preferShopee) {
            try {
              const res = await sendShopeeOffersToGroup(liveSocket, offersTargetJid, { count: 3 });
              sent = res.sent;
            } catch (shopeeErr) {
              warningLog(`WeeklyAgenda: falha Shopee Afiliados (fallback ML): ${shopeeErr.message}`);
            }
          }

          if (sent === 0) {
            const dropRes = await sendOffersDropToGroup(liveSocket, offersTargetJid, { advanceCursor: true });
            infoLog(`WeeklyAgenda: Drop de Ofertas enviado para ${offersTargetJid} (modo=${dropRes.mode})`);
          }

          state.lastOffersDropDate = dateKey;
          saveState(state);
        }
      }

      // 7. Sexta às 20:00 BRT: Rodada automática de "Quem Tem Mais Chances (+18)" no Geral (enquete com 4 membros ativos)
      const fridayGameTime = process.env.FRIDAY_GAME_TIME || "20:00";
      if (dayOfWeek === 5 && timeStr >= fridayGameTime && state.lastFridayGameDate !== dateKey) {
        const gameTargetJid = (process.env.FRIDAY_GAME_JID || DEFAULT_GROUP_JIDS.geral).trim();
        if (gameTargetJid && gameTargetJid.endsWith("@g.us")) {
          const meta = await liveSocket.groupMetadata(gameTargetJid).catch(() => null);
          const botNum = onlyNumbers(liveSocket?.user?.id || "");
          const contatos = lerContatosGrupos();
          const nomesPorNum = new Map();
          for (const c of contatos) {
            const num = onlyNumbers(c?.fone || c?.jid || "");
            if (num && c?.nome) nomesPorNum.set(num, c.nome);
          }

          const elegiveis = (meta?.participants || [])
            .map((p) => {
              const id = p?.id || "";
              const num = onlyNumbers(id);
              return { id, num, nome: nomesPorNum.get(num) || `Membro ${num.slice(-4)}` };
            })
            .filter((c) => c.id && c.num && c.num !== botNum && !isOptedOutFromGames(c.id));

          // Embaralha e pega 4 indicados
          for (let i = elegiveis.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [elegiveis[i], elegiveis[j]] = [elegiveis[j], elegiveis[i]];
          }
          const sorteados = elegiveis.slice(0, 4);

          if (sorteados.length >= 2) {
            const usedIdx = Number(state.lastFridayGameIdx ?? -1);
            const nextIdx = (usedIdx + 1) % QUEM_TEM_SEXTA_HOT.length;
            const pergunta = QUEM_TEM_SEXTA_HOT[nextIdx];
            const mencoes = sorteados.map((s) => s.id);
            const lista = sorteados.map((s, i) => `${i + 1}. @${s.num}`).join("\n");

            await liveSocket.sendMessage(gameTargetJid, {
              text:
                `🗳️ *ESQUENTA DE SEXTA — QUEM TEM MAIS CHANCES? (+18)* 🔥\n\n` +
                `❓ *${pergunta}*\n\n` +
                `🎯 *Indicados da rodada:*\n${lista}\n\n` +
                `👇 _Vote na enquete abaixo!_`,
              mentions: mencoes,
            });
            await sendGroupPoll(
              liveSocket,
              gameTargetJid,
              `🔥 ${pergunta}`.slice(0, 250),
              sorteados.map((s) => `${s.nome} (final ${s.num.slice(-4)})`.slice(0, 95)),
              true,
            );
            infoLog(`WeeklyAgenda: rodada automática de Quem Tem Hot enviada para ${gameTargetJid}`);
            state.lastFridayGameIdx = nextIdx;
          }

          state.lastFridayGameDate = dateKey;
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
