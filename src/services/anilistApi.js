import axios from "axios";

const ANILIST_URL = "https://graphql.anilist.co";

const STATUS_PT = {
  RELEASING: "Em lançamento",
  FINISHED: "Finalizado",
  NOT_YET_RELEASED: "Em breve",
  CANCELLED: "Cancelado",
  HIATUS: "Em hiato",
};

function stripHtml(text) {
  const clean = String(text || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= 320) return clean;
  return `${clean.slice(0, 317).trim()}...`;
}

function normalizeMedia(m) {
  if (!m) return null;
  return {
    title: m.title?.romaji || m.title?.english || "Sem título",
    englishTitle: m.title?.english || "",
    score: m.averageScore ?? null,
    episodes: m.episodes ?? null,
    chapters: m.chapters ?? null,
    volumes: m.volumes ?? null,
    status: STATUS_PT[m.status] || m.status || "Desconhecido",
    genres: Array.isArray(m.genres) ? m.genres.slice(0, 4).join(", ") : "",
    description: stripHtml(m.description),
    coverImage: m.coverImage?.large || "",
    siteUrl: m.siteUrl || "",
    year: m.seasonYear || m.startDate?.year || null,
  };
}

export async function searchMedia(search, type = "ANIME") {
  const query = `
    query ($search: String, $type: MediaType) {
      Media(search: $search, type: $type, isAdult: false) {
        title { romaji english }
        averageScore
        episodes
        chapters
        volumes
        status
        genres
        description(asHtml: false)
        coverImage { large }
        siteUrl
        seasonYear
        startDate { year }
      }
    }
  `;

  const { data } = await axios.post(
    ANILIST_URL,
    { query, variables: { search: String(search).trim(), type } },
    {
      timeout: 8000,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
    },
  );

  return normalizeMedia(data?.data?.Media);
}

export async function fetchTopMedia(type = "ANIME", limit = 5) {
  const query = `
    query ($type: MediaType, $limit: Int) {
      Page(page: 1, perPage: $limit) {
        media(type: $type, sort: TRENDING_DESC, isAdult: false) {
          title { romaji english }
          averageScore
          episodes
          chapters
          status
          siteUrl
        }
      }
    }
  `;

  const { data } = await axios.post(
    ANILIST_URL,
    { query, variables: { type, limit } },
    {
      timeout: 8000,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
    },
  );

  const list = data?.data?.Page?.media || [];
  return list.map(normalizeMedia).filter(Boolean);
}
