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

export function temporadaLabel(season) {
  const m = String(season?.displayName || "").match(/^(\d{4}(?:-\d{2})?)/);
  return m ? m[1] : season?.year ? String(season.year) : "";
}

export async function getStandings(slug) {
  const data = await fetchJson(`${BASE}/v2/sports/soccer/${slug}/standings`);
  const raw = data?.children?.[0]?.standings?.entries || [];
  const entries = raw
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
  return { season: temporadaLabel(data?.season), entries };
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

// Agenda de um time via ESPN (próximos e últimos jogos da liga principal dele).
const agendaCache = new Map();

function normNome(text) {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export async function getAgendaTimeESPN(nome) {
  const cacheKey = normNome(nome);
  const hit = agendaCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 15 * 60 * 1000) return hit.data;

  const slugs = [...new Set(Object.values(LIGAS).map((l) => l.slug))];
  let found = null;
  for (const slug of slugs) {
    try {
      const data = await fetchJson(`${BASE}/site/v2/sports/soccer/${slug}/teams`);
      const teams = data?.sports?.[0]?.leagues?.[0]?.teams || [];
      const match = teams
        .map((t) => t.team)
        .filter(Boolean)
        .map((team) => {
          const names = [team.displayName, team.shortDisplayName, team.name].map(normNome);
          let score = 0;
          if (names.includes(cacheKey)) score = 50;
          else if (names.some((n) => n.startsWith(cacheKey))) score = 30;
          else if (names.some((n) => n.includes(cacheKey))) score = 10;
          if (slug === "bra.1") score += 5;
          return { team, slug, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)[0];
      if (match && (!found || match.score > found.score)) found = match;
      if (found?.score >= 55) break;
    } catch {
      // Liga indisponível: tenta a próxima.
    }
  }
  if (!found) return null;

  const data = await fetchJson(
    `${BASE}/site/v2/sports/soccer/${found.slug}/teams/${found.team.id}/schedule`
  );
  const ligaNome = Object.values(LIGAS).find((l) => l.slug === found.slug)?.nome || found.slug;
  const events = (data?.events || [])
    .map((e) => {
      const comp = e.competitions?.[0];
      const [home, away] = comp?.competitors || [];
      return {
        date: e.date,
        home: home?.team?.shortDisplayName || home?.team?.displayName || "?",
        away: away?.team?.shortDisplayName || away?.team?.displayName || "?",
        homeScore: home?.score?.displayValue ?? home?.score?.value ?? home?.score,
        awayScore: away?.score?.displayValue ?? away?.score?.value ?? away?.score,
        state: comp?.status?.type?.state || e.status?.type?.state,
        venue: comp?.venue?.fullName || null,
        city: comp?.venue?.address?.city || null,
        league: ligaNome,
      };
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  // A agenda da ESPN só traz jogo já jogado: varre o scoreboard dos
  // próximos 14 dias da liga pra achar o próximo jogo do time.
  if (!events.some((e) => new Date(e.date).getTime() >= Date.now())) {
    for (let i = 0; i < 14; i++) {
      const d = new Date(Date.now() + i * 24 * 60 * 60 * 1000);
      const dateStr = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
      try {
        const dayEvents = await getScoreboard(found.slug, dateStr);
        const match = dayEvents.find((e) =>
          (e.competitions?.[0]?.competitors || []).some(
            (c) => String(c.team?.id) === String(found.team.id)
          )
        );
        if (match) {
          const comp = match.competitions[0];
          const [home, away] = comp.competitors;
          events.push({
            date: match.date,
            home: home?.team?.shortDisplayName || home?.team?.displayName || "?",
            away: away?.team?.shortDisplayName || away?.team?.displayName || "?",
            homeScore: home?.score,
            awayScore: away?.score,
            state: comp?.status?.type?.state,
            venue: comp?.venue?.fullName || null,
            city: comp?.venue?.address?.city || null,
            league: ligaNome,
          });
          break;
        }
      } catch {
        // Dia indisponível: tenta o próximo.
      }
    }
    events.sort((a, b) => new Date(a.date) - new Date(b.date));
  }
  const now = Date.now();
  const result = {
    team: found.team.displayName,
    logo: found.team.logos?.[0]?.href || null,
    league: ligaNome,
    future: events.filter((e) => new Date(e.date).getTime() >= now - 3 * 60 * 60 * 1000),
    past: events.filter((e) => new Date(e.date).getTime() < now).reverse(),
  };
  agendaCache.set(cacheKey, { at: Date.now(), data: result });
  return result;
}

// Artilharia/assistências da temporada corrente via ESPN statistics.
// (API-Football grátis só libera 2022-2024; Davi pediu só dado atualizado.)
const artilhariaCache = new Map();

function parseLeader(leader, rotulo) {
  const dv = leader?.displayValue || "";
  const jogos = Number(dv.match(/Matches:\s*(\d+)/)?.[1]) || null;
  const total = Number(dv.match(new RegExp(`${rotulo}:\\s*(\\d+)`))?.[1]) || 0;
  return {
    jogador: leader?.athlete?.displayName || "?",
    time: leader?.athlete?.team?.displayName || leader?.athlete?.team?.shortDisplayName || "",
    jogos,
    total,
  };
}

export async function getArtilhariaESPN(slug) {
  const hit = artilhariaCache.get(slug);
  if (hit && Date.now() - hit.at < 60 * 60 * 1000) return hit.data;
  const data = await fetchJson(`${BASE}/site/v2/sports/soccer/${slug}/statistics`);
  const cat = (nome) => data?.stats?.find((x) => x.name === nome)?.leaders || [];
  const result = {
    season: temporadaLabel(data?.season),
    artilheiros: cat("goalsLeaders").slice(0, 10).map((l) => parseLeader(l, "Goals")),
    assistencias: cat("assistsLeaders").slice(0, 5).map((l) => parseLeader(l, "Assists")),
  };
  artilhariaCache.set(slug, { at: Date.now(), data: result });
  return result;
}
