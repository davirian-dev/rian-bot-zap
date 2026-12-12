import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import OpenAI from "openai";
import { getRawMediaUploadData, uploadWithNodeHttp } from "../../node_modules/baileys/lib/Utils/messages-media.js";
import { encodeNewsletterMessage, generateMessageIDV2 } from "../../node_modules/baileys/lib/Utils/generics.js";
import { DEFAULT_ORIGIN } from "../../node_modules/baileys/lib/Defaults/index.js";
import { WAProto } from "../../node_modules/baileys/lib/Types/index.js";
import { getActiveSocket } from "../connection.js";
import { imageAIModel } from "./spider-x-api.js";
import { buildNewspaperCoverBuffer } from "./nightlyNewspaper.js";
import { aniversariantesHoje } from "./aniversarioService.js";
import { errorLog, infoLog, warningLog } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.resolve(__dirname, "../../database/daily-digest-state.json");
const MANUAL_EVENT_FILE = path.resolve(__dirname, "../../database/evento-salvador.json");
const DB_PATH =
  process.env.PORTAL_NOTICIAS_DB_PATH ||
  (fs.existsSync("/root/bots/portal-noticias-liberal/backend/data/noticias.db")
    ? "/root/bots/portal-noticias-liberal/backend/data/noticias.db"
    : "C:\\Projetos\\portal-noticias-liberal\\backend\\data\\noticias.db");
const LOCAL_FALLBACK_IMAGES = [
  "C:\\Projetos\\club-casalzaum\\assets\\og_brasao_1200x630.jpg",
  path.resolve(__dirname, "../../assets/images/perfil-casal.png"),
];
const REMOTE_FALLBACK_IMAGE = "https://clubcasalzaum.vercel.app/assets/og_brasao_1200x630.jpg";

function getFallbackDigestImage() {
  if (process.env.DAILY_DIGEST_FALLBACK_IMAGE) {
    return process.env.DAILY_DIGEST_FALLBACK_IMAGE;
  }
  const localFound = LOCAL_FALLBACK_IMAGES.find((p) => fs.existsSync(p));
  return localFound || REMOTE_FALLBACK_IMAGE;
}

function isSupportedImageSource(src) {
  return Boolean(src && typeof src === "string" && (src.startsWith("http") || fs.existsSync(src)));
}

const EN_WORDS = new Set(
  "the and for with from this that are was were has have had will would can could should into over under after before about their they them then than when what where which who whom why how all any but not you your our out get got new says said make made more most other some such only also back well way even still take see know year years first last long great little own right big high different small large next early young important few public bad same able being alleged denied ranks among states spending projected how much make median what owner facts revenue doctor urge update small business rules season going relationships retreat expansion creators".split(" ")
);
const PT_WORDS = new Set(
  "de da do das dos em no na nos nas por pelo pela pelos pelas para com sem que e ou mas como mais muito ja ao aos a o as os um uma uns umas seu sua seus suas foi foram ser sao esta estao tem tinha sobre apos antes entre tambem quando onde quem qual porque isso esse essa este esta aquele aquela ele ela eles elas nos voces veja confira saiba entenda anuncia recebe volta faz fazem diz dizem novo nova novos novas ano anos dia dias hoje brasil salvador bahia".split(" ")
);

function pareceIngles(texto) {
  const tokens = String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  if (tokens.length < 4) return false;
  let en = 0;
  let pt = 0;
  for (const t of tokens) {
    if (EN_WORDS.has(t)) en++;
    if (PT_WORDS.has(t)) pt++;
  }
  // Inglês claro: várias palavras EN e quase nenhuma PT
  return (en >= 3 && en > pt * 2) || (en >= 2 && pt === 0);
}

function queryNoticiasFromDb(limit = 20, maxAgeDays = 14, { excludeSentIds = [], onlyUnsent = true } = {}) {
  try {
    const db = new DatabaseSync(DB_PATH, { readOnly: true });
    const sql = onlyUnsent
      ? "SELECT * FROM noticias WHERE status = 'published' AND COALESCE(whatsapp_sent, 0) = 0 ORDER BY id DESC LIMIT ?"
      : "SELECT * FROM noticias WHERE status = 'published' ORDER BY id DESC LIMIT ?";
    const rows = db.prepare(sql).all(limit * 4);
    db.close();

    const excluded = new Set(excludeSentIds);
    const seenTitles = new Set();
    const cutoffMs = Date.now() - maxAgeDays * 86_400_000;
    const recent = (rows || [])
      .filter((r) => !excluded.has(r.id))
      .map((r) => {
        const ts = Date.parse(r.published_date || "") || 0;
        const text = `${r.title || ""} ${r.summary || ""} ${r.category || ""}`.toLowerCase();
        let priority = 0;
        if (r.image_url && r.image_url.startsWith("http")) priority += 3;
        if (/salvador|bahia|lauro de freitas/.test(text)) priority += 4;
        if (/swing|casa de swing|liberal|onlyfans|privacy|creator|famoso|famosa|\+18/.test(text)) priority += 2;
        if (/casal|trisal|menage|relacionamento aberto|nao monogamia|poliamor|atriz|ator|cantor|cantora/.test(text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))) priority += 3;
        if (/capta|investimento|rodada|valuation|us\$|milhoes|startup|expansao com ia/.test(text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))) priority -= 4;
        // O coletor do portal corta o título no meio da palavra; reconstrói
        // com o resumo (completo) mantendo o prefixo da categoria.
        let title = r.title || "";
        const summary = String(r.summary || "").trim();
        if (summary && title && !title.includes(summary)) {
          const prefix = (title.match(/^[^:]{1,30}:\s*/) || [""])[0];
          const core = title.slice(prefix.length).trim();
          if (core && summary.startsWith(core.slice(0, 40))) {
            title = summary;
          }
        }
        // Tira prefixo de categoria (ja e o titulo da secao) e sobras do coletor
        title = title
          .replace(/^[^\p{L}\d]{0,4}(Mundo Liberal|Salvador & Região|Comportamento|Radar de Eventos|Creators[^:]*|Meio Liberal[^:]*|Sexualidade[^:]*|Rolês[^:]*):\s*/iu, "")
          .replace(/\s*[-–—]\s*$/, "")
          .replace(/;\s*veja\s*[-–—]?\s*$/i, "")
          .trim();
        return { ...r, title, _pubTs: ts, _priority: priority };
      })
      .filter((r) => r._pubTs >= cutoffMs)
      .filter((r) => !pareceIngles(`${r.summary || ""} ${r.original_title || ""}`))
      .sort((a, b) => b._priority - a._priority || b._pubTs - a._pubTs)
      .filter((r) => {
        const key = (r.original_title || r.title || "").trim().toLowerCase();
        if (key && seenTitles.has(key)) return false;
        if (key) seenTitles.add(key);
        return true;
      })
      .filter((r, idx, arr) => {
        // Barra a mesma noticia reescrita (ex.: 3 versoes da Paolla/Bella)
        const tokens = new Set(normalizeTopicTokens(r.summary || r.title || ""));
        return !arr.slice(0, idx).some((prev) => {
          const prevTokens = normalizeTopicTokens(prev.summary || prev.title || "");
          return prevTokens.filter((t) => tokens.has(t)).length >= 4;
        });
      });

    return recent.slice(0, limit);
  } catch (err) {
    warningLog(`DailyDigest: Falha ao ler banco SQLite: ${err.message}`);
    return [];
  }
}

function markNoticiasAsSentInDb(articleIds = []) {
  if (!Array.isArray(articleIds) || articleIds.length === 0) return;
  try {
    const db = new DatabaseSync(DB_PATH);
    const nowStr = new Date().toISOString().replace("T", " ").slice(0, 19);
    const stmt = db.prepare(
      "UPDATE noticias SET whatsapp_sent = 1, whatsapp_sent_at = ? WHERE id = ?",
    );
    db.exec("BEGIN");
    try {
      for (const id of articleIds) {
        stmt.run(nowStr, id);
      }
      db.exec("COMMIT");
    } catch (txErr) {
      db.exec("ROLLBACK");
      throw txErr;
    } finally {
      db.close();
    }
    infoLog(`DailyDigest: ${articleIds.length} notícia(s) marcada(s) como enviadas (IDs: ${articleIds.join(", ")})`);
  } catch (err) {
    warningLog(`DailyDigest: não foi possível marcar notícias como enviadas no SQLite: ${err.message}`);
  }
}

async function triggerPortalCollectorIfNeeded(minUnsent = 4, excludeSentIds = []) {
  const current = queryNoticiasFromDb(minUnsent, 14, { excludeSentIds, onlyUnsent: true });
  if (current.length >= minUnsent) return;

  const portalUrl = process.env.PORTAL_NOTICIAS_URL || "http://127.0.0.1:8080";
  const adminKey = process.env.PORTAL_ADMIN_KEY || "casalzaum2026";
  try {
    infoLog(`DailyDigest: apenas ${current.length} notícia(s) inédita(s) no banco — acionando coletor do portal...`);
    const res = await fetch(`${portalUrl}/admin/trigger-collector`, {
      method: "POST",
      body: new URLSearchParams({ key: adminKey }),
      signal: AbortSignal.timeout(45_000),
    });
    infoLog(`DailyDigest: coletor do portal respondeu com status ${res.status}`);
  } catch (err) {
    warningLog(`DailyDigest: não foi possível acionar coletor do portal: ${err.message}`);
  }
}

async function generateControversialCaptions(mainItem) {
  const fallbackGroup = [
    `🔥 *${mainItem.title}*`,
    "",
    mainItem.summary,
    "",
    "💬 *E aí, qual a opinião de vocês? Concordam ou é exagero?*",
    mainItem.original_url ? `🔗 ${mainItem.original_url}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const fallbackChannel = [
    `🚨 *${mainItem.title}*`,
    "",
    mainItem.summary,
    "",
    "🔥 *Concordo*  |  🤡 *Exagero* — reaja abaixo!",
    mainItem.original_url ? `🔗 ${mainItem.original_url}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return { groupCaption: fallbackGroup, channelCaption: fallbackChannel };
  }

  try {
    const openai = new OpenAI({ apiKey });
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.85,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Você é o editor do Club Casalzaum (meio liberal, casas de swing, creators +18, famosos do meio, com foco em Brasil e Salvador/BA). Escreva em português do Brasil, tom provocativo, atual e polêmico para gerar debate, sem usar palavras explícitas/pornográficas que derrubem o WhatsApp. Retorne apenas JSON válido com as chaves groupCaption e channelCaption.",
        },
        {
          role: "user",
          content: `Transforme esta notícia em 2 versões curtas (máximo 5 linhas cada):
Título: ${mainItem.title}
Resumo: ${mainItem.summary}
Link: ${mainItem.original_url || ""}

Regras:
- groupCaption: resumo direto + pergunta polêmica que divida opiniões no Grupo Geral.
- channelCaption: manchete forte + gancho curioso + CTA de reação por emoji ("🔥 Concordo | 🤡 Exagero").
- Inclua o link no final se existir.`,
        },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.groupCaption && parsed.channelCaption) {
        return {
          groupCaption: parsed.groupCaption,
          channelCaption: parsed.channelCaption,
        };
      }
    }
  } catch (err) {
    warningLog(`DailyDigest: erro ao gerar copy polêmica na OpenAI, usando fallback: ${err.message}`);
  }

  return { groupCaption: fallbackGroup, channelCaption: fallbackChannel };
}

function extractDigestHeadlines(text, max = 3) {
  const lines = String(text || "")
    .split("\n")
    .map((l) => l.replace(/[*_`]/g, "").trim())
    .filter((l) => l.startsWith("•") || l.startsWith("-") || l.startsWith("🔥") || l.startsWith("💬") || l.startsWith("🔞"));

  const cleaned = lines
    .map((l) => l.replace(/^[•\-\s]+/, "").trim())
    .filter((l) => l.length >= 12);

  if (cleaned.length > 0) return cleaned.slice(0, max);

  return [
    "Destaques do meio liberal, eventos e tendências de hoje!",
    "Veja os temas mais comentados na comunidade Club Casalzaum.",
    "Comente no grupo qual assunto você quer ver amanhã!",
  ];
}

async function generateDigestAICoverFile(headlines, backgroundImageUrl = null) {
  try {
    let bgUrl = backgroundImageUrl;
    if (!bgUrl) {
      const imgData = await imageAIModel(
        "recraft-v4-1-flash-v2",
        "Fotografia editorial realista de casal elegante em lounge noturno moderno com iluminação neon quente e clima sofisticado de revista lifestyle, sem texto, sem letras, sem palavras"
      );
      if (imgData?.image) bgUrl = imgData.image;
    }

    const coverBuffer = await buildNewspaperCoverBuffer(headlines, bgUrl, {
      badgePrefix: "GIRO DE NOTÍCIAS",
      title: "CASALZAUM NEWS",
      subtitle: "DESTAQUES DO MEIO LIBERAL & COMUNIDADE",
      footer: "@casalzaumofc • Club Casalzaum",
    });

    const outPath = path.resolve(__dirname, "../../assets/temp/daily-digest-cover.jpg");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, coverBuffer);
    return outPath;
  } catch (err) {
    warningLog(`DailyDigest: falha ao gerar capa IA (${err.message})`);
    return null;
  }
}

function decodeHtmlEntities(str = "") {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]+>/g, "")
    .trim();
}

async function fetchOgImage(url) {
  if (!url || !url.startsWith("http")) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; ClubCasalzaumBot/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 30000);
    const match =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    const img = match?.[1]?.trim();
    if (!img || !img.startsWith("http")) return null;
    if (/googleusercontent\.com|gstatic\.com|news\.google\.com/i.test(img)) return null;
    return img;
  } catch {
    return null;
  }
}

const OFF_TOPIC_NEWS_PATTERN =
  /\b(missa|missas|prociss[aã]o|padroeira|igreja|cat[oó]lic|evang[eé]lic|pr[oó]prios para banho|impr[oó]prias para banho|balneabilidade|previs[aã]o do tempo|homic[ií]dio|assassinato|acidente|latroc[ií]nio|tr[aá]fico|tiroteio|morto|mortos|morta|mortas|ferido|feridos|baleado|baleados|pol[ií]cia|crime|preso|presa|viol[eê]ncia|assalto|sequestro|chacina|execu[çc][aã]o|novela|avenida brasil|cap[ií]tulo|trama|personagem|folhetim)\b/i;

const PAST_EVENT_PATTERN =
  /\b(lotou|reuniu|agitou|encerrou|aconteceu|brilhou|arrasou|emocionou|foi sucesso|noite de ontem|deixa saudade|bate recorde de p[uú]blico)\b/i;

const UPCOMING_EVENT_BOOST_PATTERN =
  /\b(festival|ingressos?|programa[cç][aã]o|fim de semana|arena fonte nova|parque de exposi[cç][oõ]es|concha ac[uú]stica|armaz[eé]m convention|wet|lauro de freitas|praia do forte|confirmad[oa]|anuncia|recebe|abre vendas|agenda|vai acontecer|acontece em)\b/i;

function loadManualSalvadorEvent() {
  try {
    if (!fs.existsSync(MANUAL_EVENT_FILE)) return null;
    const data = JSON.parse(fs.readFileSync(MANUAL_EVENT_FILE, "utf-8"));
    if (!data?.title) return null;
    if (data.expiresAt && Date.now() > Date.parse(data.expiresAt)) return null;
    const extraInfo = [data.date, data.location].filter(Boolean).join(" • ");
    return {
      id: `manual-event:${data.title.toLowerCase().slice(0, 40)}`,
      title: data.title,
      summary: extraInfo || "Agenda Club Casalzaum",
      original_url: data.url || "",
      image_url: data.image_url || null,
      section: "evento_salvador",
      topic: "🎉",
      category: "Evento em Salvador & Região",
    };
  } catch (err) {
    warningLog(`DailyDigest: erro ao ler evento-salvador.json: ${err.message}`);
    return null;
  }
}

export async function fetchUpcomingSalvadorEvent(excludeIds = []) {
  const manual = loadManualSalvadorEvent();
  if (manual) return manual;

  const excluded = new Set((excludeIds || []).map(String));
  const query =
    '(Salvador OR "Lauro de Freitas" OR "Praia do Forte" OR "Camaçari") Bahia (festival OR "Arena Fonte Nova" OR "Parque de Exposições" OR "Concha Acústica" OR "Armazém Convention" OR "WET" OR show OR festa) (ingressos OR "programação" OR "neste fim de semana" OR "acontece" OR "anuncia" OR "confirmado")';

  const cutoffMs = Date.now() - 7 * 86_400_000;
  try {
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(rssUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;

    const xml = await res.text();
    const candidates = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    let m;
    while ((m = itemRegex.exec(xml)) !== null) {
      const block = m[1];
      const rawTitle = decodeHtmlEntities((block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "");
      const link = decodeHtmlEntities((block.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || "");
      const pubDate = decodeHtmlEntities((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || "");
      const source = decodeHtmlEntities((block.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || "");
      const title = source && rawTitle.endsWith(` - ${source}`)
        ? rawTitle.slice(0, -(source.length + 3)).trim()
        : rawTitle;
      const pubTs = Date.parse(pubDate) || Date.now();
      if (!title || !link || pubTs < cutoffMs) continue;
      if (OFF_TOPIC_NEWS_PATTERN.test(title) || PAST_EVENT_PATTERN.test(title)) continue;
      if (pareceIngles(title)) continue;
      const id = `rss-event:${link}`;
      if (excluded.has(id) || excluded.has(`rss:${link}`) || excluded.has(link)) continue;

      let score = 0;
      if (UPCOMING_EVENT_BOOST_PATTERN.test(title)) score += 5;
      if (/salvador|lauro de freitas|praia do forte|bahia/i.test(title)) score += 3;
      if (/festival|arena fonte nova|parque de exposi|concha ac[uú]stica|armaz[eé]m|wet/i.test(title)) score += 4;
      // Prefere evento com data no titulo (dia/mes ou dia da semana)
      if (/\d{1,2}\s*(de|\/)\s*(janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|\d{1,2})/i.test(title)) score += 6;
      if (/(segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo)(-feira)?/i.test(title)) score += 3;
      candidates.push({
        id,
        title,
        summary: source ? `Via ${source}` : "",
        original_url: link,
        image_url: null,
        section: "evento_salvador",
        topic: "🎉",
        category: "Evento em Salvador & Região",
        _score: score,
        _pubTs: pubTs,
      });
    }

    candidates.sort((a, b) => b._score - a._score || b._pubTs - a._pubTs);
    return candidates[0] || null;
  } catch (err) {
    warningLog(`DailyDigest Evento Salvador RSS: ${err.message}`);
    return null;
  }
}

function normalizeTopicTokens(title = "") {
  return String(title)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4);
}

function isSimilarTitle(title, existingTitles) {
  const tokens = new Set(normalizeTopicTokens(title));
  if (tokens.size === 0) return false;
  for (const prev of existingTitles) {
    const prevTokens = normalizeTopicTokens(prev);
    let overlap = 0;
    for (const t of prevTokens) {
      if (tokens.has(t)) overlap++;
    }
    if (overlap >= 3) return true;
  }
  return false;
}

export async function fetchRealNewsFromRss(maxItems = 5, excludeIds = []) {
  const excluded = new Set((excludeIds || []).map(String));
  const feeds = [
    {
      section: "liberal",
      topic: "🔥",
      label: "Meio Liberal & Relacionamentos",
      query: '"relacionamento aberto" OR "não monogamia" OR poliamor OR "casa de swing" OR "clube liberal" Brasil',
    },
    {
      section: "liberal",
      topic: "🔞",
      label: "Creators & Conteúdo +18",
      query: 'OnlyFans OR Privacy OR "conteúdo adulto" OR "criadora de conteúdo" Brasil',
    },
    {
      section: "liberal",
      topic: "🌶️",
      label: "Sexualidade & Comportamento Liberal",
      query: '(swing OR fetiche OR "vida sexual" OR "casal liberal" OR "trisal" OR "ménage") Brasil',
    },
    {
      section: "salvador",
      topic: "🎉",
      label: "Rolês & Shows em Salvador",
      query: '(Salvador OR "Lauro de Freitas") Bahia (show OR balada OR festa OR festival OR "casa noturna" OR "agenda cultural")',
    },
  ];

  const perFeedResults = await Promise.all(
    feeds.map(async (feed) => {
      try {
        const cutoffMs = Date.now() - (feed.section === "liberal" ? 30 : 10) * 86_400_000;
        const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(feed.query)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(rssUrl, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) return [];
        const xml = await res.text();
        const items = [];
        const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
        let m;
        while ((m = itemRegex.exec(xml)) !== null) {
          const block = m[1];
          const rawTitle = decodeHtmlEntities((block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "");
          const link = decodeHtmlEntities((block.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || "");
          const pubDate = decodeHtmlEntities((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || "");
          const source = decodeHtmlEntities((block.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || "");
          const title = source && rawTitle.endsWith(` - ${source}`)
            ? rawTitle.slice(0, -(source.length + 3)).trim()
            : rawTitle;
          const pubTs = Date.parse(pubDate) || Date.now();
          if (!title || !link || pubTs < cutoffMs) continue;
          if (OFF_TOPIC_NEWS_PATTERN.test(title)) continue;
          if (pareceIngles(title)) continue;
          const id = `rss:${link}`;
          if (excluded.has(id) || excluded.has(link)) continue;
          items.push({
            id,
            title,
            summary: source ? `Via ${source}` : "",
            original_url: link,
            image_url: null,
            section: feed.section,
            topic: feed.topic,
            category: feed.label,
            _pubTs: pubTs,
          });
        }
        return items.sort((a, b) => b._pubTs - a._pubTs);
      } catch (err) {
        warningLog(`DailyDigest RSS (${feed.label}): ${err.message}`);
        return [];
      }
    }),
  );

  // Garante 3 pautas do bloco Liberal/Creators e no máximo 2 do bloco Salvador/RMS, sem assuntos repetidos
  const picked = [];
  const pickedTitles = [];
  const liberalLists = [perFeedResults[0] || [], perFeedResults[1] || [], perFeedResults[2] || []];
  const salvadorList = perFeedResults[3] || [];

  const tryAdd = (item) => {
    if (!item || picked.length >= maxItems) return false;
    if (isSimilarTitle(item.title, pickedTitles)) return false;
    picked.push(item);
    pickedTitles.push(item.title);
    return true;
  };

  for (let round = 0; round < 5 && picked.filter((i) => i.section === "liberal").length < 3; round++) {
    for (const list of liberalLists) {
      if (picked.filter((i) => i.section === "liberal").length >= 3) break;
      tryAdd(list[round]);
    }
  }
  for (let i = 0; i < salvadorList.length && picked.filter((x) => x.section === "salvador").length < 2; i++) {
    tryAdd(salvadorList[i]);
  }
  // Completa até maxItems priorizando pautas liberais (sem passar de 2 itens de Salvador)
  for (const list of liberalLists) {
    for (const item of list) {
      if (picked.length >= maxItems) break;
      tryAdd(item);
    }
  }

  // Tenta extrair foto real (og:image) das notícias selecionadas até encontrar
  for (const item of picked) {
    if (!picked.some((p) => p.image_url)) {
      const img = await fetchOgImage(item.original_url);
      if (img) item.image_url = img;
    }
  }

  return picked;
}

function formatMultiNewsCaptions(items) {
  const today = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date());

  const formatItem = (item) => {
    const emoji = item.topic || "🔥";
    const summaryLimpo = String(item.summary || "").replace(/;\s*veja\s*[-–—]?\s*$/i, "").trim();
    const summaryDup =
      summaryLimpo && item.title && item.title.includes(summaryLimpo.slice(0, 50));
    const sourceTag = item.summary && !summaryDup ? ` _(${item.summary})_` : "";
    return item.original_url
      ? `${emoji} *${item.title}*${sourceTag}\n🔗 ${item.original_url}`
      : `${emoji} *${item.title}*${sourceTag}`;
  };

  // Classifica cada noticia no seu topico do jornal
  const norm = (s) =>
    String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const topicoDe = (i) => {
    if (i.section === "evento_salvador") return "evento";
    const texto = norm(`${i.category || ""} ${i.title || ""}`);
    if (i.section === "salvador" || /salvador|roles|agenda cultural/.test(texto)) return "salvador";
    if (/comportamento|relacionamento|ciume|casal|traicao|amor|sexo|sexualidade/.test(texto)) return "comportamento";
    return "liberal";
  };
  const porTopico = { liberal: [], comportamento: [], salvador: [], evento: [] };
  for (const i of items) porTopico[topicoDe(i)].push(i);
  // Caps por topico; sobra do comportamento volta pro bloco principal
  const liberalItems = [...porTopico.liberal, ...porTopico.comportamento.slice(1)].slice(0, 3);
  const comportamentoItems = porTopico.comportamento.slice(0, 1);
  const salvadorItems = porTopico.salvador.slice(0, 1);
  const eventoItems = porTopico.evento.slice(0, 1);

  const bodyBlocks = [];
  const bloco = (titulo, lista, extra) => {
    if (!lista.length) return;
    if (bodyBlocks.length > 0) bodyBlocks.push("");
    bodyBlocks.push(titulo);
    bodyBlocks.push(...lista.map(formatItem));
    if (extra) bodyBlocks.push(extra);
  };
  bloco("*🔥 MEIO LIBERAL & CREATORS*", liberalItems);
  bloco("*💬 COMPORTAMENTO & RELACIONAMENTOS*", comportamentoItems,
    "💬 _E aí, concordam ou é exagero? Comenta aí!_");
  bloco("*📍 ROLÊS EM SALVADOR & REGIÃO*", salvadorItems);
  bloco("*🎉 PRÓXIMO EVENTO EM SALVADOR & REGIÃO (BORA SE CONHECER?)*", eventoItems,
    "🥂 _Quem anima colar e reunir a galera do Club? Bora marcar no grupo Salvador & Região!_");

  // Radar do Club: avisos da comunidade (sem noticia externa)
  try {
    const radar = [];
    const hojeBR = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
    const praiou = new Date(2026, 11, 20);
    const dias = Math.ceil((praiou - new Date(hojeBR.getFullYear(), hojeBR.getMonth(), hojeBR.getDate())) / 86400000);
    if (dias > 0) radar.push(`🏖️ *Praiou do Club* em Itapuã: faltam *${dias} dia(s)* (domingo, 20/12)`);
    else if (dias === 0) radar.push("🏖️ *É HOJE o Praiou do Club* em Itapuã! Bora! 🥂");
    try {
      const perfis = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../database/perfis-criadores.json"), "utf-8"));
      const total = Object.keys(perfis).length;
      if (total > 0) radar.push(`🪪 Já somos *${total} fichas* no Club — ainda não fez a sua? Manda *!setperfil* no grupo ou no PV do bot`);
    } catch (_) {}
    try {
      const anivs = aniversariantesHoje();
      if (anivs.length) {
        radar.unshift(
          `🎂 *Aniversariante(s) de hoje:* ${anivs.map((p) => `*${p.nomeArtistico || "Membro"}*`).join(", ")} — parabéns! 🥂`
        );
      }
    } catch (_) {}
    if (radar.length) {
      if (bodyBlocks.length > 0) bodyBlocks.push("");
      bodyBlocks.push("*🥂 RADAR DO CLUB*");
      bodyBlocks.push(...radar);
    }
  } catch (_) {}

  const channelFooter = [
    "📢 *Quer receber essas notícias todo dia em primeira mão?* Siga nosso Canal Oficial:",
    "👉 https://whatsapp.com/channel/0029VbEHUMvFnSz2CnO59y3L",
  ].join("\n");

  const groupCaption = [
    `☀️ *GIRO LIBERAL — BOM DIA, CLUB CASALZAUM!* (${today}) 🔥`,
    "",
    ...bodyBlocks,
    "",
    "📍 *Vai colar em algum desses rolês em Salvador ou curtiu alguma pauta?* Comenta aqui ou no grupo *Salvador & Região* pra juntar a galera do Club! 🔥👇",
    "",
    channelFooter,
  ].join("\n");

  const channelCaption = [
    `🗞️ *CASALZAUM NEWS — DESTAQUES DE HOJE* (${today}) 🔥`,
    "",
    ...bodyBlocks,
    "",
    "🔥 *Curti*  |  🤯 *Chocado* — reaja abaixo!",
    "",
    channelFooter,
  ].join("\n");

  return { groupCaption, channelCaption };
}

export async function buildTopicStyleNewsletter(limit = 5, { onlyUnsent = true } = {}) {
  const state = loadState();
  const excludeSentIds = onlyUnsent ? state.sentArticleIds || [] : [];
  let rows = queryNoticiasFromDb(15, 14, { excludeSentIds, onlyUnsent });

  // Se o SQLite local não existir/estiver vazio (ex.: VPS Linux), busca notícias reais via Google News RSS
  if (rows.length === 0) {
    rows = await fetchRealNewsFromRss(limit, excludeSentIds);
  }

  if (rows.length === 0) {
    const fallback = await generateClubCasalzaumDigest();
    const aiCoverPath = await generateDigestAICoverFile(extractDigestHeadlines(fallback));
    return {
      imageUrl: aiCoverPath || getFallbackDigestImage(),
      caption: fallback,
      groupCaption: fallback,
      channelCaption: fallback,
      articleIds: [],
    };
  }

  const selectedItems = rows.slice(0, Math.max(1, limit));

  // Garante sempre 1 evento grande que vai acontecer em Salvador e região no giro das 08h
  if (!selectedItems.some((i) => i.section === "evento_salvador")) {
    const upcomingEvent = await fetchUpcomingSalvadorEvent(excludeSentIds);
    if (
      upcomingEvent &&
      !isSimilarTitle(
        upcomingEvent.title,
        selectedItems.map((i) => i.title),
      )
    ) {
      if (selectedItems.length >= Math.max(1, limit)) {
        const lastSalvadorIdx = selectedItems.findLastIndex((i) => i.section === "salvador");
        if (lastSalvadorIdx !== -1) {
          selectedItems[lastSalvadorIdx] = upcomingEvent;
        } else {
          selectedItems[selectedItems.length - 1] = upcomingEvent;
        }
      } else {
        selectedItems.push(upcomingEvent);
      }
    }
  }

  const { groupCaption, channelCaption } = formatMultiNewsCaptions(selectedItems);
  const itemWithImage = selectedItems.find((n) => n.image_url && n.image_url.startsWith("http"));
  const finalImage =
    itemWithImage?.image_url ||
    (await generateDigestAICoverFile(selectedItems.map((n) => n.title).slice(0, 4))) ||
    getFallbackDigestImage();

  return {
    imageUrl: finalImage,
    caption: groupCaption,
    groupCaption,
    channelCaption,
    articleIds: selectedItems.map((n) => n.id),
  };
}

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
  return { lastSentDate: null };
}

function saveState(state) {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (err) {
    warningLog(`DailyDigest: não foi possível salvar estado: ${err.message}`);
  }
}

export async function generateClubCasalzaumDigest() {
  const apiKey = process.env.OPENAI_API_KEY;
  const today = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "long",
  }).format(new Date());

  const footer = [
    "",
    "📢 *Acompanhe tudo em tempo real no nosso Canal:*",
    "👉 https://whatsapp.com/channel/0029VbEHUMvFnSz2CnO59y3L",
    "",
    "_Club Casalzaum • Liberdade com elegância_",
  ].join("\n");

  if (apiKey) {
    try {
      const openai = new OpenAI({ apiKey });
      const completion = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.8,
        messages: [
          {
            role: "system",
            content:
              "Você é o editor de notícias e engajamento da comunidade Club Casalzaum (meio liberal, swing, não-monogamia ética, festas e encontros de casais). Escreva em português do Brasil, tom leve, elegante, respeitoso e envolvente, sem conteúdo explícito/pornográfico.",
          },
          {
            role: "user",
            content: `Crie a mensagem diária de hoje (${today}) exatamente no estilo de boletim de grupo de WhatsApp:

NA EDIÇÃO DE HOJE
🔥 [Manchete/tendência sobre o meio liberal ou relacionamentos abertos]
🥂 [Novidade sobre eventos, baladas liberais ou viagens de casais]
💬 [Dica prática de etiqueta, consentimento ou comunicação no meio]
✨ [Curiosidade ou tendência de comportamento entre casais]
💡 Pergunta do dia: [uma pergunta leve para gerar conversa no grupo]
🧠 Você Sabia? [um fato interessante sobre o universo liberal/não-monogâmico]

Mantenha cada linha curta, direta e com no máximo 1-2 linhas por tópico. Não adicione rodapé com link, apenas o corpo.`,
          },
        ],
      });

      const text = completion.choices?.[0]?.message?.content?.trim();
      if (text) return `${text}\n${footer}`;
    } catch (err) {
      warningLog(`DailyDigest: erro na OpenAI, usando fallback: ${err.message}`);
    }
  }

  const baseText = [
    "NA EDIÇÃO DE HOJE",
    "🔥 Comunicação clara continua sendo o maior diferencial dos casais mais respeitados no meio",
    "🥂 Fim de semana chegando: vale alinhar expectativas e limites antes de qualquer rolê",
    "💬 Regra de ouro: 'não' é resposta completa, sem precisar de justificativa",
    "✨ Cresce a busca por eventos intimistas e festas temáticas com foco em conexão",
    "💡 Pergunta do dia: O que não pode faltar para uma noite ser perfeita para o casal?",
    "🧠 Você Sabia? Combinar sinais discretos entre o casal evita qualquer saia justa em festas",
  ].join("\n");

  return `${baseText}\n${footer}`;
}

export async function resolveChannelCodeToJid(socket, code = "0029VbEHUMvFnSz2CnO59y3L") {
  try {
    if (socket && typeof socket.newsletterMetadata === "function") {
      const metadata = await socket.newsletterMetadata("invite", code);
      if (metadata && metadata.id) {
        infoLog(`DailyDigest: Canal Club Casalzaum resolvido com sucesso -> ${metadata.id}`);
        return metadata.id;
      }
    }
  } catch (err) {
    warningLog(`DailyDigest: Não foi possível resolver o código do canal (${code}): ${err.message}`);
  }
  return null;
}

function waitForMessageAck(socket, msgId, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      socket.ws?.off?.("CB:ack", onAck);
      resolve({ ok: true, timeout: true });
    }, timeoutMs);

    const onAck = (node) => {
      if (node?.attrs?.id !== msgId) return;
      clearTimeout(timer);
      socket.ws?.off?.("CB:ack", onAck);
      if (node.attrs.error) {
        resolve({ ok: false, error: node.attrs.error, node });
      } else {
        resolve({ ok: true, serverId: node.attrs.server_id, node });
      }
    };

    socket.ws?.on?.("CB:ack", onAck);
  });
}

async function trySendNewsletterImage(socket, jid, imageSource, targetCaption) {
  let tempFilePath = null;
  try {
    const { filePath, fileSha256, fileLength } = await getRawMediaUploadData(
      { url: imageSource },
      "image",
    );
    tempFilePath = filePath;

    const token = fileSha256
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const uploadInfo = await socket.refreshMediaConn(false);
    let uploadRes = null;
    for (const { hostname } of uploadInfo.hosts || []) {
      const auth = encodeURIComponent(uploadInfo.auth);
      const uploadUrl = `https://${hostname}/newsletter/newsletter-image/${token}?auth=${auth}&token=${token}`;
      try {
        const res = await uploadWithNodeHttp({
          url: uploadUrl,
          filePath,
          headers: { "Content-Type": "application/octet-stream", Origin: DEFAULT_ORIGIN },
          timeoutMs: 30_000,
        });
        if (res && (res.url || res.direct_path)) {
          uploadRes = res;
          break;
        }
      } catch {
        // try next CDN host
      }
    }

    if (uploadRes) {
      const msg = WAProto.Message.fromObject({
        imageMessage: WAProto.Message.ImageMessage.fromObject({
          url: uploadRes.url,
          directPath: uploadRes.direct_path,
          mimetype: "image/jpeg",
          caption: targetCaption,
          fileSha256,
          fileLength,
        }),
      });
      const bytes = encodeNewsletterMessage(msg);
      const msgId = generateMessageIDV2(socket.user?.id);
      const ackPromise = waitForMessageAck(socket, msgId);

      await socket.sendNode({
        tag: "message",
        attrs: {
          to: jid,
          id: msgId,
          type: "media",
          ...(uploadRes.handle ? { media_id: uploadRes.handle } : {}),
        },
        content: [{ tag: "plaintext", attrs: { mediatype: "image" }, content: bytes }],
      });

      const ack = await ackPromise;
      if (ack.ok) {
        return { ok: true, withImage: true, serverId: ack.serverId, msgId };
      }
      warningLog(`DailyDigest: newsletter image ACK error=${ack.error}`);
    }
  } catch (imgErr) {
    warningLog(`DailyDigest: falha ao enviar imagem (${imageSource}) para canal (${imgErr.message})`);
  } finally {
    if (tempFilePath) {
      await fsp.unlink(tempFilePath).catch(() => {});
    }
  }
  return null;
}

export async function sendDigestToTarget(socket, jid, digestData) {
  const isNewsletter = jid.endsWith("@newsletter");
  const targetCaption = isNewsletter
    ? digestData.channelCaption || digestData.caption
    : digestData.groupCaption || digestData.caption;
  const fallbackImage = getFallbackDigestImage();
  const candidateImages = [...new Set([digestData.imageUrl, fallbackImage])].filter(isSupportedImageSource);

  if (isNewsletter) {
    for (const imgSrc of candidateImages) {
      const sent = await trySendNewsletterImage(socket, jid, imgSrc, targetCaption);
      if (sent) return sent;
    }
    const res = await socket.sendMessage(jid, { text: targetCaption });
    return { ok: true, withImage: false, msgId: res?.key?.id };
  }

  let groupMentions = [];
  if (jid.endsWith("@g.us")) {
    try {
      const meta = await socket.groupMetadata(jid);
      groupMentions = (meta?.participants || []).map((p) => p.id).filter(Boolean);
    } catch {}
  }
  const groupCaption = groupMentions.length > 0 ? `${targetCaption}\n\n📢 @todos` : targetCaption;

  for (const imgSrc of candidateImages) {
    try {
      const res = await socket.sendMessage(jid, {
        image: { url: imgSrc },
        caption: groupCaption,
        mentions: groupMentions,
      });
      return { ok: true, withImage: true, msgId: res?.key?.id };
    } catch (imgErr) {
      warningLog(`DailyDigest: falha ao enviar imagem (${imgSrc}) para grupo (${imgErr.message})`);
    }
  }

  const res = await socket.sendMessage(jid, { text: groupCaption, mentions: groupMentions });
  return { ok: true, withImage: false, msgId: res?.key?.id };
}

let digestIntervalStarted = false;

export function startDailyNewsDigest(socket) {
  if (digestIntervalStarted) return;
  digestIntervalStarted = true;

  const rawTargets =
    process.env.DAILY_DIGEST_JIDS || process.env.CLUB_CASALZAUM_GROUP_JID || "";
  let targetJids = rawTargets
    .split(",")
    .map((j) => j.trim())
    .filter(Boolean);
  const rawTimes = process.env.DAILY_DIGEST_TIMES || process.env.DAILY_DIGEST_TIME || "08:00";
  const targetTimes = rawTimes
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .sort();

  // Auto-resolução do canal Club Casalzaum caso ainda não esteja na lista
  const defaultChannelCode = process.env.DAILY_DIGEST_CHANNEL_CODE || "0029VbEHUMvFnSz2CnO59y3L";
  if (defaultChannelCode && !targetJids.some((j) => j.endsWith("@newsletter"))) {
    resolveChannelCodeToJid(socket, defaultChannelCode).then((resolvedJid) => {
      if (resolvedJid && !targetJids.includes(resolvedJid)) {
        targetJids.push(resolvedJid);
        infoLog(`DailyDigest: Canal adicionado à lista de disparos: ${resolvedJid}`);
      }
    });
  }

  if (targetJids.length === 0 && !defaultChannelCode) {
    infoLog(
      "DailyDigest: DAILY_DIGEST_JIDS / CLUB_CASALZAUM_GROUP_JID não definido no .env — envio automático em espera.",
    );
    return;
  }

  infoLog(
    `DailyDigest: agendado diariamente nos horários ${targetTimes.join(", ")} (BRT) para ${targetJids.length} destino(s): ${targetJids.join(", ")}`,
  );

  let isSendingDigest = false;

  const runDailyCheck = async () => {
    if (isSendingDigest) return;
    isSendingDigest = true;
    try {
      const nowTime = getCurrentTimeBR();
      const todayKey = getTodayKey();
      const state = loadState();
      const sentSlots = Array.isArray(state.sentSlots) ? state.sentSlots : [];

      const dueSlot = targetTimes.find(
        (slot) => nowTime >= slot && !sentSlots.includes(`${todayKey}|${slot}`),
      );
      if (!dueSlot) return;

      const liveSocket = getActiveSocket() || socket;
      if (!liveSocket?.user) return;

      await triggerPortalCollectorIfNeeded(4, state.sentArticleIds || []);
      const digestData = await buildTopicStyleNewsletter(6, { onlyUnsent: true });
      let anySent = false;

      for (let i = 0; i < targetJids.length; i++) {
        const jid = targetJids[i];
        if (i > 0) {
          const jitterMs = 20_000 + Math.floor(Math.random() * 25_000);
          await new Promise((resolve) => setTimeout(resolve, jitterMs));
        }
        try {
          const result = await sendDigestToTarget(liveSocket, jid, digestData);
          infoLog(`DailyDigest: pauta enviada (${dueSlot}) para ${jid} (imagem=${result.withImage})`);
          anySent = true;
        } catch (sendErr) {
          errorLog(`DailyDigest: falha ao enviar para ${jid}: ${sendErr.message}`);
        }
      }

      if (anySent) {
        markNoticiasAsSentInDb(digestData.articleIds);
        const prevIds = Array.isArray(state.sentArticleIds) ? state.sentArticleIds : [];
        const mergedIds = [...new Set([...prevIds, ...(digestData.articleIds || [])])].slice(-200);
        const mergedSlots = [...new Set([...sentSlots, `${todayKey}|${dueSlot}`])].slice(-30);
        saveState({
          lastSentDate: todayKey,
          sentAt: new Date().toISOString(),
          sentArticleIds: mergedIds,
          sentSlots: mergedSlots,
        });
      }
    } catch (err) {
      errorLog(`DailyDigest: falha ao enviar boletim: ${err.message}`);
    } finally {
      isSendingDigest = false;
    }
  };

  setTimeout(runDailyCheck, 8_000);
  setInterval(runDailyCheck, 30_000);
}
