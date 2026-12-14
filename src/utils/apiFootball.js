// API-Football (api-sports.io) — plano Free: 100 requisições/dia,
// temporadas 2022-2024 e sem parâmetros next/last (testado em 14/12/2026).
// Uso atual: só identificar time e fixtures de hoje/amanhã (dado atual).
// Artilharia saiu daqui pra ESPN (temporada corrente) a pedido do Davi:
// nada de dado de temporada velha no bot.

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
  return apiGet(`fixtures?date=${dateISO}`, 15 * 60 * 1000);
}
