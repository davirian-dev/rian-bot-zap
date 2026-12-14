// API-Football (api-sports.io) — plano Free: 100 requisições/dia,
// temporadas 2022-2024 e sem parâmetros next/last (testado em 14/12/2026).
// Por isso tudo aqui tem cache em memória com TTL.
const BASE = "https://v3.football.api-sports.io";

// Temporada mais recente que o plano grátis libera.
export const TEMPORADA_FREE = 2024;

export const LIGAS_API_FOOTBALL = {
  brasileirao: { id: 71, nome: "Brasileirão Série A" },
  premier: { id: 39, nome: "Premier League" },
  laliga: { id: 140, nome: "La Liga" },
  seriea: { id: 135, nome: "Serie A (Itália)" },
  italia: { id: 135, nome: "Serie A (Itália)" },
  bundesliga: { id: 78, nome: "Bundesliga" },
  ligue1: { id: 61, nome: "Ligue 1" },
  champions: { id: 2, nome: "Champions League" },
  libertadores: { id: 13, nome: "Libertadores" },
};

const cache = new Map();

async function apiGet(path, ttlMs) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data;

  const key = process.env.API_FOOTBALL_KEY;
  if (!key) throw new Error("API_FOOTBALL_KEY não configurada");

  const r = await fetch(`${BASE}/${path}`, {
    headers: { "x-apisports-key": key },
    signal: AbortSignal.timeout(15000),
  });
  const data = await r.json().catch(() => null);
  const errors = data?.errors;
  const hasErrors = errors && (Array.isArray(errors) ? errors.length : Object.keys(errors).length);
  if (!r.ok || hasErrors) {
    const msg = JSON.stringify(errors || {});
    if (/limit|requests/i.test(msg) || r.status === 429) {
      const err = new Error("limite diário da API-Football atingido");
      err.code = "LIMITE";
      throw err;
    }
    throw new Error(`API-Football ${r.status}: ${msg.slice(0, 160)}`);
  }
  const response = data?.response || [];
  cache.set(path, { at: Date.now(), data: response });
  return response;
}

export async function getArtilharia(leagueId, season = TEMPORADA_FREE) {
  const list = await apiGet(`players/topscorers?league=${leagueId}&season=${season}`, 6 * 60 * 60 * 1000);
  return list.slice(0, 10).map((p) => {
    const st = p.statistics?.[0] || {};
    return {
      jogador: p.player?.name || "?",
      time: st.team?.name || "",
      gols: st.goals?.total ?? 0,
      assistencias: st.goals?.assists ?? null,
    };
  });
}

export async function buscarTime(nome) {
  const list = await apiGet(`teams?search=${encodeURIComponent(nome)}`, 24 * 60 * 60 * 1000);
  const teams = list.map((t) => t.team).filter(Boolean);
  if (!teams.length) return null;
  const norm = (s) =>
    (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const q = norm(nome);
  // Prefere nome exato e time brasileiro/sênior (evita W, U20, de outro país).
  const score = (t) => {
    let s = 0;
    if (norm(t.name) === q) s += 50;
    if (norm(t.name).startsWith(q)) s += 20;
    if (t.country === "Brazil") s += 15;
    if (/\b(W|U20|U19|U17|II|B)\b/i.test(t.name)) s -= 30;
    return s;
  };
  return teams.sort((a, b) => score(b) - score(a))[0];
}

// Plano grátis só libera fixtures de ontem/hoje/amanhã por data.
export async function getJogosNaData(dateISO) {
  return apiGet(`fixtures?date=${dateISO}`, 60 * 60 * 1000);
}
