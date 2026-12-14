import axios from "axios";

export const LEAGUES = {
  bra: { slug: "bra.1", name: "Brasileirão Série A" },
  brasileirao: { slug: "bra.1", name: "Brasileirão Série A" },
  lib: { slug: "conmebol.libertadores", name: "Copa Libertadores" },
  libertadores: { slug: "conmebol.libertadores", name: "Copa Libertadores" },
  ucl: { slug: "uefa.champions", name: "UEFA Champions League" },
  champions: { slug: "uefa.champions", name: "UEFA Champions League" },
  pl: { slug: "eng.1", name: "Premier League" },
  premier: { slug: "eng.1", name: "Premier League" },
  laliga: { slug: "esp.1", name: "La Liga" },
  espanhol: { slug: "esp.1", name: "La Liga" },
};

export function resolveLeague(input) {
  const key = String(input || "bra").trim().toLowerCase();
  return LEAGUES[key] || LEAGUES.bra;
}

export async function fetchScoreboard(leagueKey = "bra") {
  const league = resolveLeague(leagueKey);
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${league.slug}/scoreboard`;
  const { data } = await axios.get(url, { timeout: 8000 });
  const events = Array.isArray(data?.events) ? data.events : [];

  const matches = events.map((ev) => {
    const comp = ev?.competitions?.[0] || {};
    const competitors = Array.isArray(comp.competitors) ? comp.competitors : [];
    const homeComp = competitors.find((c) => c.homeAway === "home") || competitors[0] || {};
    const awayComp = competitors.find((c) => c.homeAway === "away") || competitors[1] || {};

    const broadcasts = Array.isArray(comp.broadcasts)
      ? comp.broadcasts
          .flatMap((b) => (Array.isArray(b.names) ? b.names : [b.media?.shortName]))
          .filter(Boolean)
      : [];

    const dateObj = ev?.date ? new Date(ev.date) : null;
    const time = dateObj
      ? dateObj.toLocaleString("pt-BR", {
          timeZone: "America/Sao_Paulo",
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

    return {
      home: homeComp?.team?.shortDisplayName || homeComp?.team?.displayName || "Mandante",
      away: awayComp?.team?.shortDisplayName || awayComp?.team?.displayName || "Visitante",
      homeScore: homeComp?.score ?? "0",
      awayScore: awayComp?.score ?? "0",
      status: comp?.status?.type?.shortDetail || ev?.status?.type?.description || "",
      state: comp?.status?.type?.state || "pre",
      time,
      broadcasts: Array.from(new Set(broadcasts)),
    };
  });

  return { league, matches };
}

export async function fetchStandings(leagueKey = "bra") {
  const league = resolveLeague(leagueKey);
  const url = `https://site.web.api.espn.com/apis/v2/sports/soccer/${league.slug}/standings`;
  const { data } = await axios.get(url, { timeout: 8000 });

  const entries =
    data?.children?.[0]?.standings?.entries ||
    data?.standings?.entries ||
    [];

  const rows = entries.slice(0, 20).map((entry, idx) => {
    const stats = Array.isArray(entry.stats) ? entry.stats : [];
    const getStat = (name) => {
      const found = stats.find((s) => s.name === name || s.abbreviation === name);
      return found?.value ?? found?.displayValue ?? 0;
    };

    return {
      rank: Number(getStat("rank")) || idx + 1,
      team: entry?.team?.shortDisplayName || entry?.team?.displayName || `Time ${idx + 1}`,
      points: Number(getStat("points")) || 0,
      played: Number(getStat("gamesPlayed")) || 0,
      wins: Number(getStat("wins")) || 0,
      draws: Number(getStat("ties")) || 0,
      losses: Number(getStat("losses")) || 0,
      gd: Number(getStat("pointDifferential")) || 0,
    };
  });

  rows.sort((a, b) => a.rank - b.rank);
  return { league, rows };
}

export function getBroadcastGuide() {
  return [
    "📺 *Principais transmissões no Brasil:*",
    "• *Brasileirão:* Globo, SporTV, Premiere, CazéTV (Record/YouTube)",
    "• *Libertadores:* Globo, ESPN, Disney+, Paramount+",
    "• *Champions League:* SBT, TNT, Max",
    "• *Premier League / La Liga:* ESPN e Disney+",
  ].join("\n");
}
