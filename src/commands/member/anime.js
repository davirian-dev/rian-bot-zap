import { PREFIX } from "../../config.js";
import { translateToPt } from "../../utils/translatePt.js";

const STATUS = {
  FINISHED: "Finalizado",
  RELEASING: "Em lançamento",
  NOT_YET_RELEASED: "Ainda não lançado",
  CANCELLED: "Cancelado",
  HIATUS: "Em hiato",
};

const FORMATS = {
  TV: "TV",
  TV_SHORT: "TV curta",
  MOVIE: "Filme",
  SPECIAL: "Especial",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Música",
};

const GENRES = {
  Action: "Ação",
  Adventure: "Aventura",
  Comedy: "Comédia",
  Drama: "Drama",
  Fantasy: "Fantasia",
  Horror: "Terror",
  Mystery: "Mistério",
  Romance: "Romance",
  "Sci-Fi": "Ficção científica",
  "Slice of Life": "Slice of Life",
  Sports: "Esportes",
  Supernatural: "Sobrenatural",
  Thriller: "Suspense",
  Psychological: "Psicológico",
  Mecha: "Mecha",
  Music: "Música",
};

function cleanText(text, max = 350) {
  const clean = (text || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > max ? `${clean.slice(0, max).trim()}…` : clean;
}

async function searchAnime(query) {
  const graphql = `query ($search: String) {
    Page(perPage: 5) {
      media(search: $search, type: ANIME, isAdult: false, sort: SEARCH_MATCH) {
        title { romaji english }
        averageScore
        episodes
        seasonYear
        status
        format
        genres
        description(asHtml: false)
        coverImage { large }
        siteUrl
        externalLinks { site url type }
      }
    }
  }`;
  const r = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: graphql, variables: { search: query } }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`AniList ${r.status}`);
  const data = await r.json();
  return data?.data?.Page?.media || [];
}

const STREAMING_PRIORITY = ["Crunchyroll", "Netflix", "Prime Video", "Amazon Prime Video", "Disney+", "Max", "HBO Max", "Globoplay", "YouTube", "Hulu"];

function streamingLinks(anime) {
  const seen = new Set();
  const links = (anime.externalLinks || []).filter((l) => {
    if (l.type !== "STREAMING" || !l.url || seen.has(l.site)) return false;
    seen.add(l.site);
    return true;
  });
  links.sort((a, b) => {
    const ia = STREAMING_PRIORITY.indexOf(a.site);
    const ib = STREAMING_PRIORITY.indexOf(b.site);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const br = links.filter((l) => STREAMING_PRIORITY.slice(0, 9).includes(l.site));
  return (br.length ? br : links).slice(0, 4);
}

export default {
  name: "anime",
  description: "Busca anime e mostra ficha com capa, nota e sinopse",
  commands: ["anime"],
  usage: `${PREFIX}anime kimetsu no yaiba`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return sendReply(`🎌 Usa: *${PREFIX}anime nome do anime*\nEx.: *${PREFIX}anime kimetsu no yaiba*`);
    }

    let results;
    try {
      results = await searchAnime(query);
    } catch {
      return sendReply("🎌 Não consegui buscar anime agora. Tenta de novo em instantes.");
    }
    if (!results.length) {
      return sendReply(`🎌 Nenhum anime encontrado pra *${query}*. Confere o nome e tenta de novo.`);
    }

    const anime = results[0];
    const title = anime.title?.romaji || anime.title?.english || query;
    const english =
      anime.title?.english && anime.title.english !== title ? `\n🇺🇸 ${anime.title.english}` : "";
    const score = anime.averageScore ? `⭐ ${(anime.averageScore / 10).toFixed(1)}/10` : "⭐ sem nota";
    const genres = (anime.genres || []).map((g) => GENRES[g] || g).join(", ");
    const synopsis = await translateToPt(cleanText(anime.description));
    const streaming = streamingLinks(anime);
    const others = results
      .slice(1)
      .map((a, i) => `${i + 2}. ${a.title?.romaji || a.title?.english}${a.seasonYear ? ` (${a.seasonYear})` : ""}`)
      .join("\n");

    const text =
      `🎌 *${title}*${english}\n` +
      `${score} • 📺 ${anime.episodes ? `${anime.episodes} episódio(s)` : "episódios a confirmar"}` +
      `${anime.seasonYear ? ` • 📅 ${anime.seasonYear}` : ""}\n` +
      `🎬 ${FORMATS[anime.format] || anime.format || "Anime"} • ${STATUS[anime.status] || anime.status || ""}` +
      (genres ? `\n🏷️ ${genres}` : "") +
      (synopsis ? `\n\n📖 ${synopsis}` : "") +
      (streaming.length
        ? `\n\n▶️ *Onde assistir:*\n` +
          streaming.map((l) => `• ${l.site}: ${l.url}`).join("\n") +
          `\n_(catálogo pode variar por país)_`
        : "") +
      (anime.siteUrl ? `\n\n🔗 ${anime.siteUrl}` : "") +
      (others ? `\n\n*Outros resultados:*\n${others}` : "");

    if (anime.coverImage?.large && sendImageFromURL) {
      try {
        return await sendImageFromURL(anime.coverImage.large, text);
      } catch {
        // Se a capa falhar, manda só o texto.
      }
    }
    return sendReply(text);
  },
};
