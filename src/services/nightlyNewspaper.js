import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import OpenAI from "openai";
import sharp from "sharp";
import { getActiveSocket } from "../connection.js";
import { imageAIModel } from "./spider-x-api.js";
import { errorLog, infoLog, warningLog } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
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

async function generateNewspaperData(messages) {
  const quietFallbacks = [
    "URGENTE: Sinais vitais fracos! Hoje só o grilo cantou nos grupos do Club!",
    "Modo biblioteca ativado: a galera só ficou espiando sem mandar um 'oi'!",
    "Cadê a resenha? Bora acordar esse grupo agora com um !eununca ou !gravapegapassa!",
  ];

  const fallbackHeadlines =
    !messages || messages.length < 8
      ? quietFallbacks
      : [
          "O grupo ferveu hoje com muito flerte, risadas e resenha aberta!",
          "Clima esquentando para a noite — quem puxa o próximo !eununca ou !fariaounaofaria?",
          "Faltou sua fofoca ou opinião nessa edição? Manda no chat agora!",
        ];

  const buildCaption = (headlines) =>
    [
      "🗞️ *JORNAL DO CLUB CASALZAUM — EDIÇÃO DAS 20H* 🔥",
      "",
      "📰 *ASSUNTOS DO DIA NO GRUPO:*",
      ...headlines.map((h) => `• ${h}`),
      "",
      "💬 *E aí, faltou alguma fofoca nessa edição? Manda no chat!* 😈🥂",
    ].join("\n");

  const openrouterKey = process.env.OPENROUTER_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;
  const apiKey = openrouterKey || openaiKey;

  if (!apiKey || !messages || messages.length < 3) {
    return { headlines: fallbackHeadlines, caption: buildCaption(fallbackHeadlines) };
  }

  try {
    const sample = messages
      .slice(-60)
      .map((m) => `${m.sender}: ${m.text}`)
      .join("\n");

    const client = new OpenAI({
      apiKey,
      ...(openrouterKey ? { baseURL: "https://openrouter.ai/api/v1" } : {}),
    });

    const isQuietDay = messages.length < 15;
    const quietInstruction = isQuietDay
      ? " ATENÇÃO: Hoje teve POUCAS mensagens (" +
        messages.length +
        " no dia) — então coloque bastante humor zoando que o grupo ficou parado, quase morto ou parecendo biblioteca, chamando a galera pra acordar!"
      : "";

    const completion = await client.chat.completions.create({
      model: openrouterKey
        ? process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini"
        : process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.9,
      messages: [
        {
          role: "system",
          content:
            "Você é o editor bem-humorado, zoeiro e fofoqueiro do 'Jornal do Club Casalzaum'. Leia as mensagens reais dos grupos da comunidade hoje e crie EXATAMENTE 5 manchetes curtas, engraçadas e envolventes (máximo 95 caracteres cada, sem emojis em excesso, sem conteúdo explícito) resumindo os assuntos, resenhas e clima dos grupos para gerar interação." +
            quietInstruction,
        },
        {
          role: "user",
          content: `Mensagens reais de hoje no grupo:\n\n${sample}\n\nResponda APENAS um JSON válido neste formato:\n{"headlines": ["Manchete 1", "Manchete 2", "Manchete 3", "Manchete 4", "Manchete 5"]}`,
        },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content?.trim() || "";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed?.headlines) && parsed.headlines.length > 0) {
        const headlines = parsed.headlines
          .map((h) => String(h).trim())
          .filter(Boolean)
          .slice(0, 5);
        if (headlines.length > 0) {
          return { headlines, caption: buildCaption(headlines) };
        }
      }
    }
    return { headlines: fallbackHeadlines, caption: buildCaption(fallbackHeadlines) };
  } catch (err) {
    warningLog(`NightlyNewspaper: erro na IA, usando fallback: ${err.message}`);
    return { headlines: fallbackHeadlines, caption: buildCaption(fallbackHeadlines) };
  }
}

function escapeXml(str) {
  return String(str)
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
  }
  return lines;
}

export async function buildNewspaperCoverBuffer(
  headlines,
  backgroundImageUrl = null,
  {
    badgePrefix = "EDIÇÃO DAS 20H",
    title = "JORNAL CASALZAUM",
    subtitle = "O PLANTÃO OFICIAL DO QUE ROLOU HOJE NO GRUPO",
    footer = "💬 Concorda ou faltou fofoca? Comenta aí embaixo!",
  } = {}
) {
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
    <rect x="64" y="48" width="370" height="44" rx="22" fill="#ff3b7f"/>
    <text x="249" y="77" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#ffffff">${escapeXml(badgePrefix)} • ${escapeXml(dataHoje)}</text>
    <text x="64" y="170" font-family="Impact, Arial Black, sans-serif" font-size="94" font-weight="900" letter-spacing="2" fill="#ffd447">${escapeXml(title)}</text>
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

      const { headlines, caption } = await generateNewspaperData(
        state.date === todayKey ? state.messages : []
      );

      let bgUrl = null;
      try {
        const imgData = await imageAIModel(
          "recraft-v4-1-flash-v2",
          "Fotografia editorial realista de casal e amigos em lounge noturno elegante com iluminação neon quente e clima de festa, foco na parte superior/central, sem absolutamente nenhum texto, sem letras, sem palavras, sem placas, sem revista"
        );
        if (imgData?.image) bgUrl = imgData.image;
      } catch (imgErr) {
        warningLog(`NightlyNewspaper: falha ao gerar foto de fundo (${imgErr.message})`);
      }

      let coverBuffer = null;
      try {
        coverBuffer = await buildNewspaperCoverBuffer(headlines, bgUrl);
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
