import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import OpenAI from "openai";
import { getActiveSocket } from "../connection.js";
import { imageAIModel } from "./spider-x-api.js";
import { errorLog, infoLog, warningLog } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// sharp é opcional/lazy: sem ele, o Jornal falha na capa, mas o resto do bot
// (middlewares, comandos que importam isAdmin) continua carregando.
let sharpModule = null;
async function loadSharp() {
  if (!sharpModule) {
    sharpModule = (await import("sharp")).default;
  }
  return sharpModule;
}
const STATE_FILE = path.resolve(__dirname, "../../database/nightly-newspaper-state.json");

function getTodayKey() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
}

function getCurrentTimeBR() {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, "utf-8"));
    }
  } catch {
    // ignore
  }
  return { date: getTodayKey(), messages: [], lastSentDate: null };
}

function saveState(state) {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (err) {
    warningLog(`NightlyNewspaper: falha ao salvar estado: ${err.message}`);
  }
}

const CLUB_CASALZAUM_COMMUNITY_SOURCE_JIDS = [
  "120363431011611307@g.us", // 🥂 Geral | Club Casalzaum
  "120363414212554664@g.us", // 💲 Criadores & Network | Club Casalzaum
  "120363430589324185@g.us", // 📍 Salvador & Região | Club Casalzaum
  "120363411525326617@g.us", // 🔥 Casais & Solteiras | Club Casalzaum
  "120363413761989677@g.us", // 💬 Contos Eróticos | Club Casalzaum
  "120363411572682861@g.us", // 🥳 Festas & Eventos | Club Casalzaum
  "120363433159833176@g.us", // 40+ Liberal | Club Casalzaum
  "120363428541092914@g.us", // 👑 Casadas e Solteiras | Club Casalzaum
];

function getTargetGroupJids() {
  const raw = process.env.DAILY_DIGEST_JIDS || process.env.CLUB_CASALZAUM_GROUP_JID || "";
  return raw
    .split(",")
    .map((j) => j.trim())
    .filter((j) => j.endsWith("@g.us"));
}

function getSourceGroupJids() {
  const raw = process.env.NIGHTLY_NEWSPAPER_SOURCE_JIDS || "";
  const custom = raw
    .split(",")
    .map((j) => j.trim())
    .filter((j) => j.endsWith("@g.us"));
  if (custom.length > 0) return custom;
  return CLUB_CASALZAUM_COMMUNITY_SOURCE_JIDS;
}

export function recordGroupMessageForNewspaper(remoteJid, senderName, text) {
  if (!remoteJid || !remoteJid.endsWith("@g.us")) return;
  const sources = getSourceGroupJids();
  if (!sources.includes(remoteJid)) return;

  const clean = String(text || "").trim();
  if (!clean || clean.length < 4 || clean.startsWith("/") || clean.startsWith("!") || clean.startsWith("#auto-")) return;

  const today = getTodayKey();
  const state = loadState();
  if (state.date !== today) {
    state.date = today;
    state.messages = [];
  }

  state.messages.push({
    sender: (senderName || "Membro").slice(0, 30),
    text: clean.slice(0, 180),
  });

  if (state.messages.length > 120) {
    state.messages = state.messages.slice(-120);
  }

  saveState(state);
}

export async function generateNewspaperData(messages) {
  const isQuietDay = !messages || messages.length < 15;

  const fallbackTabloid = isQuietDay
    ? {
        mainHeadline: "PLANTÃO: CADÊ A RESENHA DO CLUB?",
        subHeadline: "GRUPO EM MODO BIBLIOTECA, GRILO CANTANDO E GALERA SÓ ESPIANDO!",
        leadText:
          "Hoje o clima no Club Casalzaum parecia até sala de espera! Poucas mensagens, muito mistério e a galera tímida no chat. Confira o giro completo:",
        stories: [
          { title: "Sinais vitais fracos", body: "Hoje o grupo quase entrou em modo silêncio total. Só os guerreiros de plantão mantiveram o chat respirando." },
          { title: "Só na espiadinha", body: "Muita gente visualizando todas as mensagens, mas na hora de mandar um 'oi' ou puxar assunto ninguém se mexe!" },
          { title: "Cadê o fogo?", body: "A turma que promete causar no fim de semana sumiu justo hoje. Será que estão guardando energia pra madrugada?" },
          { title: "Jogos esperando", body: "Os comandos !eununca, !gravapegapassa e !duelo ficaram parados esperando alguém puxar a primeira rodada." },
          { title: "PV sob suspeita", body: "Se o grupo ficou quieto, tem gente apostando que a verdadeira movimentação tá rolando escondida nos privados!" },
          { title: "Hora de acordar!", body: "Ainda dá tempo de salvar o dia: quem vai ter coragem de mandar a primeira provocação e agitar a noite?" },
        ],
        closingTitle: "E AÍ, VAI ACORDAR?",
        closingText: "Bora tirar o grupo do gelo! Manda um !eununca, !roleta ou puxa resenha agora porque a noite tá só começando!",
      }
    : {
        mainHeadline: "FOGO NO PARQUINHO DO CLUB!",
        subHeadline: "FLERTES, RESENHA SEM FILTRO E NOVIDADES AGITAM OS GRUPOS HOJE!",
        leadText:
          "O dia no Club Casalzaum não deixou ninguém em paz! Entre provocações, apresentações quentes e risadas sem censura, confira as quentinhas do dia:",
        stories: [
          { title: "Clima lá em cima", body: "A resenha rolou solta nos grupos da comunidade com muita troca de ideia, risadas e aquele flerte de respeito." },
          { title: "Apresentações on", body: "Casais e solteiras marcaram presença no chat mostrando que o networking e a sintonia do Club estão afiados." },
          { title: "Jogos pegando fogo", body: "A galera testou as dinâmicas e comandos novos no grupo, garantindo risadas e respostas que deram o que falar." },
          { title: "PV na pauta", body: "O papo sobre privacidade, respeito e PV liberado voltou com força — lembrando sempre que consentimento é lei!" },
          { title: "Esquenta pro rolê", body: "O pessoal já começou a combinar os planos, festas e encontros pra não deixar a noite passar em branco." },
          { title: "De olho na noite", body: "Com a Dinâmica da Semana das 21h chegando, todo mundo já tá preparando o terreno pra movimentar o chat." },
        ],
        closingTitle: "E AÍ, QUAL A BOA?",
        closingText: "Com esse saldo explosivo hoje, a pergunta que não quer calar: o grupo vai pegar fogo na madrugada ou vai dormir cedo?",
      };

  const buildCaption = (tabloid) => {
    const bullets = (tabloid.stories || [])
      .slice(0, 6)
      .map((s) => `• *${s.title}:* ${s.body}`);
    return [
      "🗞️ *JORNAL CASALZÃO — EDIÇÃO EXTRA DAS 20H* 🔥",
      "",
      `🚨 *${tabloid.mainHeadline}*`,
      `_${tabloid.subHeadline}_`,
      "",
      ...bullets,
      "",
      `💬 *${tabloid.closingTitle}* ${tabloid.closingText} 😈🥂`,
    ].join("\n");
  };

  const openrouterKey = process.env.OPENROUTER_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;
  const apiKey = openrouterKey || openaiKey;

  if (!apiKey || !messages || messages.length < 3) {
    return {
      tabloid: fallbackTabloid,
      headlines: fallbackTabloid.stories.map((s) => `${s.title}: ${s.body}`),
      caption: buildCaption(fallbackTabloid),
    };
  }

  try {
    const sample = messages
      .filter((m) => m?.text && !String(m.text).trim().startsWith("#auto-"))
      .slice(-70)
      .map((m) => `${m.sender}: ${m.text}`)
      .join("\n");

    const client = new OpenAI({
      apiKey,
      ...(openrouterKey ? { baseURL: "https://openrouter.ai/api/v1" } : {}),
    });

    const quietInstruction = isQuietDay
      ? ` ATENÇÃO: Hoje teve POUCAS mensagens (${messages.length} no dia) — então zoe bastante com humor que o grupo ficou parado, quase morto ou parecendo biblioteca, chamando a galera pra acordar!`
      : "";

    const completion = await client.chat.completions.create({
      model: openrouterKey
        ? process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini"
        : process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.9,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Você é o editor zoeiro, fofoqueiro e bem-humorado do tabloide 'JORNAL CASALZÃO' (comunidade Club Casalzaum). Leia as mensagens reais de hoje e crie uma edição estilo tabloide de fofocas (sem conteúdo sexual explícito, sem expor telefones, mantendo o humor divertido e provocativo)." +
            quietInstruction,
        },
        {
          role: "user",
          content: `Mensagens reais de hoje nos grupos do Club Casalzaum:\n\n${sample}\n\nResponda APENAS um JSON válido com estas chaves exatas:\n{\n  "mainHeadline": "MANCHETE PRINCIPAL EM MAIÚSCULAS (máx 34 caracteres)",\n  "subHeadline": "SUBMANCHETE EM MAIÚSCULAS (máx 70 caracteres)",\n  "leadText": "Parágrafo introdutório divertido resumindo o clima do dia (máx 170 caracteres)",\n  "stories": [\n    {"title": "Título curto (máx 26 chars)", "body": "Texto fofoqueiro curto (máx 175 chars)"} // EXATAMENTE 6 matérias\n  ],\n  "closingTitle": "CHAMADA FINAL CURTA (ex: E AÍ, SEXTOU!)",\n  "closingText": "Frase final divertida chamando a galera pra comentar (máx 140 chars)"\n}`,
        },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content?.trim() || "";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed?.mainHeadline && Array.isArray(parsed?.stories) && parsed.stories.length >= 4) {
        const stories = parsed.stories
          .slice(0, 6)
          .map((s) => ({
            title: String(s?.title || "Destaque").trim().slice(0, 32),
            body: String(s?.body || "").trim().slice(0, 210),
          }))
          .filter((s) => s.body);

        while (stories.length < 6) {
          stories.push(fallbackTabloid.stories[stories.length]);
        }

        const tabloid = {
          mainHeadline: String(parsed.mainHeadline).trim().toUpperCase().slice(0, 42),
          subHeadline: String(parsed.subHeadline || fallbackTabloid.subHeadline).trim().toUpperCase().slice(0, 82),
          leadText: String(parsed.leadText || fallbackTabloid.leadText).trim().slice(0, 200),
          stories,
          closingTitle: String(parsed.closingTitle || fallbackTabloid.closingTitle).trim().toUpperCase().slice(0, 28),
          closingText: String(parsed.closingText || fallbackTabloid.closingText).trim().slice(0, 175),
        };
        return {
          tabloid,
          headlines: stories.map((s) => `${s.title}: ${s.body}`),
          caption: buildCaption(tabloid),
        };
      }
    }
    return {
      tabloid: fallbackTabloid,
      headlines: fallbackTabloid.stories.map((s) => `${s.title}: ${s.body}`),
      caption: buildCaption(fallbackTabloid),
    };
  } catch (err) {
    warningLog(`NightlyNewspaper: erro na IA, usando fallback: ${err.message}`);
    return {
      tabloid: fallbackTabloid,
      headlines: fallbackTabloid.stories.map((s) => `${s.title}: ${s.body}`),
      caption: buildCaption(fallbackTabloid),
    };
  }
}

function stripSvgUnsafeEmojis(str) {
  return String(str || "")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function escapeXml(str) {
  return stripSvgUnsafeEmojis(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapTextLines(text, maxChars = 42, maxLines = 3) {
  const words = String(text || "").replace(/\s+/g, " ").trim().split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (current && lines.length >= maxLines) {
    // Texto estourou o card: marca com reticências em vez de cortar seco
    lines[maxLines - 1] = lines[maxLines - 1].replace(/[\s,;:]+$/, "") + "…";
  }
  return lines;
}

async function buildTabloidCoverBuffer(tabloid) {
  const sharp = await loadSharp();
  const W = 1080;
  const H = 1620;

  const dataExtenso = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date());
  const dataFormatada = dataExtenso.charAt(0).toUpperCase() + dataExtenso.slice(1);

  const subLines = wrapTextLines(tabloid.subHeadline || "", 36, 2);
  const leadLines = wrapTextLines(tabloid.leadText || "", 68, 3);
  const closingLines = wrapTextLines(tabloid.closingText || "", 46, 3);

  const cardPalette = [
    { header: "#db2777", titleColor: "#ffffff", bg: "#3b0724", accent: "#f472b6" },
    { header: "#eab308", titleColor: "#111111", bg: "#26210c", accent: "#fde047" },
    { header: "#dc2626", titleColor: "#ffffff", bg: "#2b0909", accent: "#f87171" },
    { header: "#5b21b6", titleColor: "#ffffff", bg: "#1e1038", accent: "#c084fc" },
    { header: "#15803d", titleColor: "#ffffff", bg: "#0c2416", accent: "#4ade80" },
    { header: "#c2410c", titleColor: "#ffffff", bg: "#291207", accent: "#fb923c" },
  ];

  const getIllustrationSvg = (idx, x, y, w, h, pal) => {
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (idx === 0) {
      // Silhueta glamourosa com coroa dourada e corações
      return `
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${pal.bg}"/>
        <circle cx="${cx}" cy="${cy - 12}" r="26" fill="#09090b"/>
        <path d="M${cx - 56} ${y + h} Q${cx} ${cy + 4} ${cx + 56} ${y + h} Z" fill="#09090b"/>
        <polygon points="${cx - 18},${cy - 36} ${cx - 12},${cy - 52} ${cx},${cy - 41} ${cx + 12},${cy - 52} ${cx + 18},${cy - 36}" fill="#fde047"/>
        <circle cx="${x + 48}" cy="${cy - 16}" r="12" fill="#f472b6" opacity="0.85"/>
        <circle cx="${x + 62}" cy="${cy - 16}" r="12" fill="#f472b6" opacity="0.85"/>
        <polygon points="${x + 37},${cy - 11} ${x + 73},${cy - 11} ${x + 55},${cy + 10}" fill="#f472b6" opacity="0.85"/>
        <circle cx="${x + w - 58}" cy="${cy + 6}" r="9" fill="#fb7185" opacity="0.85"/>
        <circle cx="${x + w - 47}" cy="${cy + 6}" r="9" fill="#fb7185" opacity="0.85"/>
        <polygon points="${x + w - 66},${cy + 10} ${x + w - 39},${cy + 10} ${x + w - 52},${cy + 25}" fill="#fb7185" opacity="0.85"/>
      `;
    }
    if (idx === 1) {
      // Silhueta misteriosa com ponto de interrogação gigante
      return `
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${pal.bg}"/>
        <circle cx="${cx}" cy="${cy}" r="52" fill="#fde047" opacity="0.16"/>
        <circle cx="${cx}" cy="${cy - 14}" r="28" fill="#09090b"/>
        <path d="M${cx - 58} ${y + h} Q${cx} ${cy + 2} ${cx + 58} ${y + h} Z" fill="#09090b"/>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="60" fill="#fde047">?</text>
      `;
    }
    if (idx === 2) {
      // Carimbo inclinado PLANTÃO + sirene vermelha
      return `
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${pal.bg}"/>
        <circle cx="${x + 44}" cy="${cy}" r="24" fill="#ef4444" opacity="0.25"/>
        <circle cx="${x + 44}" cy="${cy}" r="14" fill="#ef4444"/>
        <g transform="translate(${cx + 18}, ${cy}) rotate(-8)">
          <rect x="-92" y="-26" width="184" height="52" rx="6" fill="none" stroke="#ef4444" stroke-width="5"/>
          <text x="0" y="13" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="34" letter-spacing="3" fill="#ef4444">PLANTÃO!</text>
        </g>
      `;
    }
    if (idx === 3) {
      // Dois perfis frente a frente com coração/faísca no meio
      return `
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${pal.bg}"/>
        <circle cx="${x + 68}" cy="${cy - 12}" r="22" fill="#09090b"/>
        <path d="M${x + 26} ${y + h} Q${x + 68} ${cy + 6} ${x + 108} ${y + h} Z" fill="#09090b"/>
        <circle cx="${x + w - 68}" cy="${cy - 12}" r="22" fill="#09090b"/>
        <path d="M${x + w - 108} ${y + h} Q${x + w - 68} ${cy + 6} ${x + w - 26} ${y + h} Z" fill="#09090b"/>
        <circle cx="${cx - 10}" cy="${cy - 16}" r="13" fill="#e11d48"/>
        <circle cx="${cx + 10}" cy="${cy - 16}" r="13" fill="#e11d48"/>
        <polygon points="${cx - 22},${cy - 11} ${cx + 22},${cy - 11} ${cx},${cy + 14}" fill="#e11d48"/>
      `;
    }
    if (idx === 4) {
      // Grupo conversando com balões de fala
      return `
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${pal.bg}"/>
        <rect x="${x + 36}" y="${y + 14}" width="84" height="34" rx="14" fill="#ffffff"/>
        <text x="${x + 78}" y="${y + 39}" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="900" fill="#18181b">•••</text>
        <rect x="${x + w - 120}" y="${y + 18}" width="84" height="34" rx="14" fill="#4ade80"/>
        <text x="${x + w - 78}" y="${y + 43}" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="900" fill="#09090b">•••</text>
        <circle cx="${x + 72}" cy="${y + h - 34}" r="17" fill="#09090b"/>
        <path d="M${x + 42} ${y + h} Q${x + 72} ${y + h - 20} ${x + 102} ${y + h} Z" fill="#09090b"/>
        <circle cx="${cx}" cy="${y + h - 38}" r="19" fill="#09090b"/>
        <path d="M${cx - 34} ${y + h} Q${cx} ${y + h - 22} ${cx + 34} ${y + h} Z" fill="#09090b"/>
        <circle cx="${x + w - 72}" cy="${y + h - 34}" r="17" fill="#09090b"/>
        <path d="M${x + w - 102} ${y + h} Q${x + w - 72} ${y + h - 20} ${x + w - 42} ${y + h} Z" fill="#09090b"/>
      `;
    }
    // Selo +18 neon + triângulo de alerta
    return `
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${pal.bg}"/>
      <circle cx="${cx - 34}" cy="${cy}" r="38" fill="none" stroke="#ef4444" stroke-width="6"/>
      <text x="${cx - 34}" y="${cy + 13}" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="36" fill="#ef4444">18+</text>
      <polygon points="${cx + 52},${cy - 34} ${cx + 90},${cy + 30} ${cx + 14},${cy + 30}" fill="none" stroke="#fb923c" stroke-width="5"/>
      <text x="${cx + 52}" y="${cy + 20}" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="34" fill="#fb923c">!</text>
    `;
  };

  const stories = (tabloid.stories || []).slice(0, 6);
  const colW = 324;
  const gapX = 18;
  const startX = 36;
  const rowY = [598, 998];
  const cardH = 382;

  const storyCardsSvg = stories
    .map((story, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = startX + col * (colW + gapX);
      const y = rowY[row];
      const pal = cardPalette[idx % cardPalette.length];

      const titleLines = wrapTextLines(story.title || `Destaque #${idx + 1}`, 19, 2);
      const bodyLines = wrapTextLines(story.body || "", 26, 7);

      return `
        <g>
          <rect x="${x}" y="${y}" width="${colW}" height="${cardH}" fill="#fbf8f0" stroke="#18181b" stroke-width="2.5"/>
          <rect x="${x}" y="${y}" width="${colW}" height="62" fill="${pal.header}"/>
          ${titleLines
            .map(
              (tl, ti) =>
                `<text x="${x + colW / 2}" y="${y + (titleLines.length === 1 ? 39 : 26 + ti * 24)}" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="22" font-weight="800" fill="${pal.titleColor}">${escapeXml(tl)}</text>`
            )
            .join("")}
          ${getIllustrationSvg(idx, x + 10, y + 70, colW - 20, 118, pal)}
          ${bodyLines
            .map(
              (bl, bi) =>
                `<text x="${x + 14}" y="${y + 214 + bi * 24}" font-family="Georgia, Times New Roman, serif" font-size="19" font-weight="600" fill="#18181b">${escapeXml(bl)}</text>`
            )
            .join("")}
        </g>
      `;
    })
    .join("\n");

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="paperBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f6f1e4"/>
        <stop offset="50%" stop-color="#efe8d5"/>
        <stop offset="100%" stop-color="#f5efe0"/>
      </linearGradient>
    </defs>

    <!-- Fundo papel de jornal -->
    <rect width="${W}" height="${H}" fill="url(#paperBg)"/>
    <rect x="18" y="18" width="${W - 36}" height="${H - 36}" fill="none" stroke="#18181b" stroke-width="3"/>

    <!-- Faixa topo EDIÇÃO EXTRA -->
    <rect x="280" y="28" width="520" height="46" rx="4" fill="#111111"/>
    <text x="540" y="61" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="30" letter-spacing="4" fill="#ffffff">EDIÇÃO EXTRA • 20H</text>
    <circle cx="315" cy="51" r="10" fill="#ef4444"/>
    <circle cx="765" cy="51" r="10" fill="#ef4444"/>

    <!-- Selo esquerdo -->
    <g transform="translate(115, 165)">
      <circle cx="0" cy="0" r="68" fill="#111111" stroke="#c81e1e" stroke-width="5"/>
      <text x="0" y="-12" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="24" fill="#ffe135">CLUB</text>
      <text x="0" y="22" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="34" fill="#ffffff">+18</text>
      <text x="0" y="45" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="800" fill="#f87171">SEM FILTRO</text>
    </g>

    <!-- Título JORNAL CASALZÃO -->
    <text x="515" y="160" text-anchor="middle" font-family="Georgia, Impact, serif" font-size="94" font-weight="900" letter-spacing="2" fill="#111111">JORNAL</text>
    <text x="515" y="236" text-anchor="middle" font-family="Georgia, Impact, serif" font-size="88" font-weight="900" letter-spacing="1" fill="#c81e1e">CASALZÃO</text>

    <!-- Tagline lateral inclinada -->
    <g transform="translate(920, 152) rotate(-7)">
      <text x="0" y="-26" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="800" fill="#18181b">O seu boletim</text>
      <text x="0" y="0" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="800" fill="#18181b">diário de fofocas,</text>
      <text x="0" y="26" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="800" fill="#18181b">tretas e resenha</text>
      <text x="0" y="52" text-anchor="middle" font-family="Arial, sans-serif" font-size="23" font-weight="900" fill="#c81e1e">sem filtro!</text>
    </g>

    <!-- Barra de metadados -->
    <line x1="36" y1="256" x2="${W - 36}" y2="256" stroke="#18181b" stroke-width="3"/>
    <text x="540" y="280" text-anchor="middle" font-family="Arial, sans-serif" font-size="19" font-weight="800" fill="#18181b">Grupo: Club Casalzaum   |   Circulação: WhatsApp / Grupos   |   Data: ${escapeXml(dataFormatada)}</text>
    <line x1="36" y1="292" x2="${W - 36}" y2="292" stroke="#18181b" stroke-width="3"/>

    <!-- Faixa amarela manchete principal -->
    <rect x="36" y="304" width="${W - 72}" height="76" fill="#ffe135" stroke="#111111" stroke-width="2"/>
    <text x="540" y="357" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="48" letter-spacing="1" fill="#111111">${escapeXml(tabloid.mainHeadline || "PLANTÃO DO CLUB CASALZAUM")}</text>

    <!-- Faixa preta submanchete -->
    <rect x="36" y="384" width="${W - 72}" height="96" fill="#111111"/>
    ${subLines
      .map(
        (sl, si) =>
          `<text x="540" y="${subLines.length === 1 ? 444 : 424 + si * 40}" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="34" letter-spacing="1" fill="#ffffff">${escapeXml(sl)}</text>`
      )
      .join("")}

    <!-- Texto de abertura -->
    ${leadLines
      .map(
        (ll, li) =>
          `<text x="540" y="${512 + li * 28}" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="22" font-weight="700" fill="#18181b">${escapeXml(ll)}</text>`
      )
      .join("")}

    <!-- Grade 3x2 de 6 matérias -->
    ${storyCardsSvg}

    <!-- Rodapé final chamativo -->
    <rect x="36" y="1402" width="${W - 72}" height="178" fill="#111111" stroke="#c81e1e" stroke-width="3"/>
    <rect x="36" y="1402" width="14" height="178" fill="#ffe135"/>
    <text x="540" y="1458" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="48" letter-spacing="2" fill="#ffe135">${escapeXml(tabloid.closingTitle || "E AÍ, QUAL A BOA?")}</text>
    ${closingLines
      .map(
        (cl, ci) =>
          `<text x="540" y="${1498 + ci * 28}" text-anchor="middle" font-family="Arial, sans-serif" font-size="23" font-weight="700" fill="#ffffff">${escapeXml(cl)}</text>`
      )
      .join("")}
  </svg>`;

  return await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toBuffer();
}

export async function buildNewspaperCoverBuffer(
  headlinesOrTabloid,
  backgroundImageUrl = null,
  {
    badgePrefix = "EDIÇÃO DAS 20H",
    title = "JORNAL CASALZÃO",
    subtitle = "O PLANTÃO OFICIAL DO QUE ROLOU HOJE NO GRUPO",
    footer = "💬 Concorda ou faltou fofoca? Comenta aí embaixo!",
  } = {}
) {
  const sharp = await loadSharp();
  if (headlinesOrTabloid && !Array.isArray(headlinesOrTabloid) && Array.isArray(headlinesOrTabloid.stories)) {
    return await buildTabloidCoverBuffer(headlinesOrTabloid);
  }
  const headlines = headlinesOrTabloid;
  const W = 1080;
  const H = 1350;

  let bgBuffer;
  if (backgroundImageUrl) {
    try {
      const resp = await fetch(backgroundImageUrl, { signal: AbortSignal.timeout(15000) });
      if (resp.ok) {
        const rawBuf = Buffer.from(await resp.arrayBuffer());
        bgBuffer = await sharp(rawBuf).resize(W, H, { fit: "cover", position: "center" }).toBuffer();
      }
    } catch (err) {
      warningLog(`NightlyNewspaper: falha ao baixar imagem de fundo (${err.message})`);
    }
  }

  if (!bgBuffer) {
    const fallbackBgSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1a0912"/>
          <stop offset="50%" stop-color="#2c0b1e"/>
          <stop offset="100%" stop-color="#0d0d14"/>
        </linearGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#bg)"/>
    </svg>`;
    bgBuffer = await sharp(Buffer.from(fallbackBgSvg)).png().toBuffer();
  }

  const dataHoje = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());

  const cards = [];
  const items = (headlines || []).slice(0, 5);
  const compact = items.length > 3;
  let cursorY = compact ? 460 : 670;

  items.forEach((headline, idx) => {
    const lines = wrapTextLines(headline, compact ? 54 : 50, compact ? 2 : 3);
    const lineStep = compact ? 34 : 38;
    const cardHeight = (compact ? 44 : 46) + lines.length * (compact ? 34 : 40);
    const labelSize = compact ? 19 : 21;
    const textSize = compact ? 27 : 30;
    const labelY = cursorY + (compact ? 30 : 38);
    const textStartY = cursorY + (compact ? 62 : 76);

    cards.push(`
      <rect x="64" y="${cursorY}" width="952" height="${cardHeight}" rx="18" fill="rgba(12, 10, 18, 0.84)" stroke="#ff3b7f" stroke-width="2"/>
      <rect x="64" y="${cursorY}" width="10" height="${cardHeight}" rx="5" fill="#ffd447"/>
      <text x="96" y="${labelY}" font-family="Segoe UI, Arial, sans-serif" font-size="${labelSize}" font-weight="800" fill="#ffd447">DESTAQUE #${idx + 1}</text>
      ${lines
        .map(
          (line, li) =>
            `<text x="96" y="${textStartY + li * lineStep}" font-family="Segoe UI, Arial, sans-serif" font-size="${textSize}" font-weight="700" fill="#ffffff">${escapeXml(line)}</text>`
        )
        .join("")}
    `);
    cursorY += cardHeight + (compact ? 16 : 22);
  });

  const overlaySvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(10,8,16,0.72)"/>
        <stop offset="32%" stop-color="rgba(10,8,16,0.12)"/>
        <stop offset="55%" stop-color="rgba(10,8,16,0.68)"/>
        <stop offset="100%" stop-color="rgba(8,6,14,0.96)"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#shade)"/>
    <rect x="64" y="48" width="470" height="44" rx="22" fill="#ff3b7f"/>
    <text x="299" y="77" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#ffffff">${escapeXml(badgePrefix)} • ${escapeXml(dataHoje)}</text>
    <text x="64" y="170" font-family="Impact, Arial Black, sans-serif" font-size="76" font-weight="900" letter-spacing="1" fill="#ffd447">${escapeXml(title)}</text>
    <text x="66" y="214" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="700" fill="#f5f5f5">${escapeXml(subtitle)}</text>
    <line x1="64" y1="238" x2="1016" y2="238" stroke="#ffd447" stroke-width="4"/>
    ${cards.join("\n")}
    <text x="540" y="1295" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="700" fill="#ffd447">${escapeXml(footer)}</text>
  </svg>`;

  return await sharp(bgBuffer)
    .composite([{ input: Buffer.from(overlaySvg), top: 0, left: 0 }])
    .jpeg({ quality: 92 })
    .toBuffer();
}

let newspaperStarted = false;

export function startNightlyNewspaper(socket) {
  if (newspaperStarted) return;
  newspaperStarted = true;

  const targetTime = process.env.NIGHTLY_NEWSPAPER_TIME || "20:00";
  const targetGroups = getTargetGroupJids();

  if (targetGroups.length === 0) {
    infoLog("NightlyNewspaper: nenhum grupo @g.us configurado — em espera.");
    return;
  }

  infoLog(`NightlyNewspaper: agendado diariamente às ${targetTime} (BRT) para ${targetGroups.join(", ")}`);

  let isSending = false;

  const runCheck = async () => {
    if (isSending) return;
    isSending = true;
    try {
      const nowTime = getCurrentTimeBR();
      if (nowTime < targetTime) return;

      const todayKey = getTodayKey();
      const state = loadState();
      if (state.lastSentDate === todayKey) return;

      const liveSocket = getActiveSocket() || socket;
      if (!liveSocket?.user) return;

      const { tabloid, caption } = await generateNewspaperData(
        state.date === todayKey ? state.messages : []
      );

      let coverBuffer = null;
      try {
        coverBuffer = await buildNewspaperCoverBuffer(tabloid);
      } catch (compErr) {
        warningLog(`NightlyNewspaper: falha ao compor capa do jornal (${compErr.message})`);
      }

      let anySent = false;
      for (const jid of targetGroups) {
        try {
          let mentions = [];
          if (jid.endsWith("@g.us")) {
            try {
              const meta = await liveSocket.groupMetadata(jid);
              mentions = (meta?.participants || []).map((p) => p.id).filter(Boolean);
            } catch {}
          }
          const finalCaption = mentions.length > 0 ? `${caption}\n\n📢 @todos` : caption;
          if (coverBuffer) {
            await liveSocket.sendMessage(jid, { image: coverBuffer, caption: finalCaption, mentions });
          } else {
            await liveSocket.sendMessage(jid, { text: finalCaption, mentions });
          }
          infoLog(`NightlyNewspaper: edição das 20h enviada para ${jid} (imagem=${Boolean(coverBuffer)}, marcados=${mentions.length})`);
          anySent = true;
        } catch (sendErr) {
          errorLog(`NightlyNewspaper: falha ao enviar para ${jid}: ${sendErr.message}`);
        }
      }

      if (anySent) {
        state.lastSentDate = todayKey;
        saveState(state);
      }
    } catch (err) {
      errorLog(`NightlyNewspaper: erro geral: ${err.message}`);
    } finally {
      isSending = false;
    }
  };

  setTimeout(runCheck, 12_000);
  setInterval(runCheck, 30_000);
}
