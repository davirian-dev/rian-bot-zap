import { PREFIX } from "../../config.js";

const UA = "ClubCasalzaumBot/1.0 (WhatsApp community bot)";

function cleanText(text, max = 220) {
  const clean = (text || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > max ? `${clean.slice(0, max).trim()}…` : clean;
}

async function instantAnswer(query) {
  const url =
    `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}` +
    `&format=json&no_html=1&skip_disambig=1`;
  const r = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`DuckDuckGo ${r.status}`);
  return r.json();
}

async function wikipediaSearch(query) {
  const url =
    `https://pt.wikipedia.org/w/api.php?action=query&list=search` +
    `&srsearch=${encodeURIComponent(query)}&format=json&srlimit=5`;
  const r = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`Wikipedia ${r.status}`);
  const data = await r.json();
  return data?.query?.search || [];
}

export default {
  name: "googlesearch",
  description: "Pesquisa um tema e lista resultados com trecho e link",
  commands: ["googlesearch", "google"],
  usage: `${PREFIX}googlesearch moana`,
  handle: async ({ fullArgs, sendReply }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return sendReply(`🔎 Usa: *${PREFIX}googlesearch tema*\nEx.: *${PREFIX}googlesearch moana*`);
    }

    const [instant, wiki] = await Promise.allSettled([
      instantAnswer(query),
      wikipediaSearch(query),
    ]);
    const ddg = instant.status === "fulfilled" ? instant.value : null;
    const pages = wiki.status === "fulfilled" ? wiki.value : [];
    const googleLink = `https://www.google.com/search?q=${encodeURIComponent(query)}`;

    const parts = [`🔎 *BUSCA: ${query}*`];

    if (ddg?.AbstractText) {
      parts.push(
        `📌 *${ddg.Heading || query}*\n${cleanText(ddg.AbstractText, 400)}` +
          (ddg.AbstractURL ? `\n${ddg.AbstractURL}` : "")
      );
    }

    const seen = new Set([ddg?.AbstractURL].filter(Boolean));
    const results = [];
    for (const page of pages) {
      const link = `https://pt.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`;
      if (seen.has(link)) continue;
      if (/porn|xxx/i.test(page.title + " " + (page.snippet || ""))) continue;
      seen.add(link);
      results.push(`• *${page.title}*\n${cleanText(page.snippet)}\n${link}`);
      if (results.length >= 4) break;
    }

    const related = [];
    for (const topic of ddg?.RelatedTopics || []) {
      const items = topic.Topics || [topic];
      for (const item of items) {
        if (!item?.FirstURL || item.FirstURL.includes("duckduckgo.com/c/")) continue;
        if (seen.has(item.FirstURL)) continue;
        seen.add(item.FirstURL);
        related.push(`• ${cleanText(item.Text, 140)}\n${item.FirstURL}`);
        if (related.length >= 3) break;
      }
      if (related.length >= 3) break;
    }

    if (results.length) parts.push(results.join("\n\n"));
    if (related.length) parts.push(`*Relacionados:*\n${related.join("\n\n")}`);

    if (parts.length === 1) {
      parts.push("Não achei resumo direto pra esse tema.");
    }
    parts.push(`🌐 *Buscar no Google:*\n${googleLink}`);

    return sendReply(parts.join("\n\n"));
  },
};
