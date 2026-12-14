import { PREFIX } from "../../config.js";
import { translateToPt } from "../../utils/translatePt.js";

// Títulos em português que a base (TVMaze) só conhece pelo nome original/inglês.
const TITULOS_PT = {
  "pousando no amor": "Crash Landing on You",
  "round 6": "Squid Game",
  "pretendente surpresa": "Business Proposal",
  "rainha das lagrimas": "Queen of Tears",
  "sorriso real": "King the Land",
  "meu demonio favorito": "My Demon",
  "vejo voce na proxima vida": "See You in My 19th Life",
  "pretendente surpresa 2": "Business Proposal",
  "o amor mora ao lado": "Love Next Door",
  "quando o telefone toca": "When the Phone Rings",
  "se a vida te der tangerinas": "When Life Gives You Tangerines",
  "classe dos herois fracos": "Weak Hero Class 1",
  "desgraca ao seu dispor": "Doom at Your Service",
  "apesar de tudo amor": "Nevertheless",
  "vincenzo": "Vincenzo",
  "goblin": "Guardian: The Lonely and Great God",
  "o rei de porcelana": "The King's Affection",
  "hometown cha cha cha": "Hometown Cha-Cha-Cha",
  "startup": "Start-Up",
  "itaewon class": "Itaewon Class",
  "hotel del luna": "Hotel del Luna",
  "meu amor das estrelas": "My Love from the Star",
  "descendentes do sol": "Descendants of the Sun",
  "o que houve com a secretaria kim": "What's Wrong with Secretary Kim",
  "a lenda do mar azul": "The Legend of the Blue Sea",
};

const GENRES = {
  Drama: "Drama",
  Comedy: "Comédia",
  Romance: "Romance",
  Thriller: "Suspense",
  Crime: "Crime",
  Action: "Ação",
  Fantasy: "Fantasia",
  Horror: "Terror",
  Mystery: "Mistério",
  "Science-Fiction": "Ficção científica",
  Family: "Família",
  Medical: "Médico",
  Legal: "Jurídico",
  History: "Histórico",
  War: "Guerra",
  Music: "Música",
  Sports: "Esportes",
  Supernatural: "Sobrenatural",
};

function normalize(text) {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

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

async function searchDorama(query) {
  const r = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`TVMaze ${r.status}`);
  const data = await r.json();
  const asian = ["Korean", "Japanese", "Chinese", "Thai", "Taiwanese"];
  return (data || [])
    .map((item) => ({
      show: item.show,
      rank: (item.score || 0) + (asian.includes(item.show?.language) ? 2 : 0),
    }))
    .sort((a, b) => b.rank - a.rank)
    .map((item) => item.show);
}

export default {
  name: "dorama",
  description: "Busca dorama/série asiática e mostra ficha com capa e sinopse",
  commands: ["dorama", "kdrama"],
  usage: `${PREFIX}dorama crash landing on you`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return sendReply(
        `🎭 Usa: *${PREFIX}dorama nome do dorama*\nEx.: *${PREFIX}dorama pousando no amor* ou *${PREFIX}dorama crash landing on you*`
      );
    }

    const translated = TITULOS_PT[normalize(query)];
    let results;
    try {
      results = await searchDorama(translated || query);
    } catch {
      return sendReply("🎭 Não consegui buscar dorama agora. Tenta de novo em instantes.");
    }
    if (!results.length) {
      return sendReply(
        `🎭 Não achei *${query}*.\nA base conhece a maioria pelo título original/inglês — tenta assim, ex.: *${PREFIX}dorama queen of tears*`
      );
    }

    const show = results[0];
    const year = show.premiered ? show.premiered.slice(0, 4) : null;
    const status = show.status === "Running" ? "Em exibição" : show.status === "Ended" ? "Finalizada" : show.status;
    const score = show.rating?.average ? `⭐ ${Number(show.rating.average).toFixed(1)}/10` : "⭐ sem nota";
    const genres = (show.genres || []).map((g) => GENRES[g] || g).join(", ");
    const channel = show.network?.name || show.webChannel?.name;
    const synopsis = await translateToPt(cleanText(show.summary));
    const others = results
      .slice(1, 5)
      .map((s, i) => `${i + 2}. ${s.name}${s.premiered ? ` (${s.premiered.slice(0, 4)})` : ""}`)
      .join("\n");

    const text =
      `🎭 *${show.name}*` +
      (translated ? `\n🇧🇷 ${query}` : "") +
      `\n${score}${year ? ` • 📅 ${year}` : ""}${status ? ` • ${status}` : ""}` +
      (genres ? `\n🏷️ ${genres}` : "") +
      (channel ? `\n📺 ${channel}` : "") +
      (show.language ? ` • 🗣️ ${show.language}` : "") +
      (synopsis ? `\n\n📖 ${synopsis}` : "") +
      (show.url ? `\n\n🔗 ${show.url}` : "") +
      (others ? `\n\n*Outros resultados:*\n${others}` : "");

    const image = show.image?.original || show.image?.medium;
    if (image && sendImageFromURL) {
      try {
        return await sendImageFromURL(image, text);
      } catch {
        // Se a capa falhar, manda só o texto.
      }
    }
    return sendReply(text);
  },
};
