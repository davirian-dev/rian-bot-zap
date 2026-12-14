// Futebol via ESPN (host site.web.api, que responde da VPS; site.api bloqueia).
const BASE = "https://site.web.api.espn.com/apis";

export const LIGAS = {
  brasileirao: { slug: "bra.1", nome: "Brasileirão Série A" },
  serieb: { slug: "bra.2", nome: "Brasileirão Série B" },
  libertadores: { slug: "conmebol.libertadores", nome: "Libertadores" },
  premier: { slug: "eng.1", nome: "Premier League" },
  laliga: { slug: "esp.1", nome: "La Liga" },
  seriea: { slug: "ita.1", nome: "Serie A (Itália)" },
  bundesliga: { slug: "ger.1", nome: "Bundesliga" },
  ligue1: { slug: "fra.1", nome: "Ligue 1" },
  portugal: { slug: "por.1", nome: "Liga Portugal" },
  champions: { slug: "uefa.champions", nome: "Champions League" },
};

export function hojeBR() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

async function fetchJson(url) {
  const r = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`ESPN ${r.status}`);
  return r.json();
}

export async function getScoreboard(slug, date = null) {
  const q = date ? `?dates=${date.replaceAll("-", "")}` : "";
  const data = await fetchJson(`${BASE}/site/v2/sports/soccer/${slug}/scoreboard${q}`);
  return data?.events || [];
}

export async function getStandings(slug) {
  const data = await fetchJson(`${BASE}/v2/sports/soccer/${slug}/standings`);
  const entries = data?.children?.[0]?.standings?.entries || [];
  return entries
    .map((en) => {
      const stat = (name) => en.stats?.find((s) => s.name === name)?.displayValue ?? "";
      return {
        rank: Number(stat("rank")) || 99,
        team: en.team?.displayName || en.team?.name || "?",
        points: stat("points"),
        played: stat("gamesPlayed"),
        wins: stat("wins"),
        ties: stat("ties"),
        losses: stat("losses"),
        diff: stat("pointDifferential"),
      };
    })
    .sort((a, b) => a.rank - b.rank);
}

export function formatEvent(event) {
  const comp = event.competitions?.[0];
  const [home, away] = comp?.competitors || [];
  const state = event.status?.type?.state;
  const clock = event.status?.displayClock;
  const time = new Date(event.date).toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
  });
  const homeName = home?.team?.shortDisplayName || home?.team?.displayName || "?";
  const awayName = away?.team?.shortDisplayName || away?.team?.displayName || "?";
  if (state === "in") {
    return `🔴 ${homeName} ${home?.score ?? 0} x ${away?.score ?? 0} ${awayName}${clock ? ` (${clock})` : ""}`;
  }
  if (state === "post") {
    return `✅ ${homeName} ${home?.score ?? 0} x ${away?.score ?? 0} ${awayName} (fim)`;
  }
  return `🕐 ${time} — ${homeName} x ${awayName}`;
}

export async function getJogosDoDia() {
  const date = hojeBR();
  const ligas = ["brasileirao", "libertadores", "champions", "premier", "laliga", "seriea", "bundesliga", "ligue1", "portugal"];
  const results = await Promise.allSettled(
    ligas.map(async (key) => ({ liga: LIGAS[key], events: await getScoreboard(LIGAS[key].slug, date) }))
  );
  return results
    .filter((r) => r.status === "fulfilled" && r.value.events.length)
    .map((r) => r.value);
}
