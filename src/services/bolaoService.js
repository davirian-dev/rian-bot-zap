import fs from "node:fs";
import path from "node:path";
import { DATABASE_DIR } from "../config.js";

function getDbPath(customDbPath) {
  return customDbPath || path.join(DATABASE_DIR, "bolao.json");
}

function readDb(customDbPath) {
  const filePath = getDbPath(customDbPath);
  if (!fs.existsSync(filePath)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) || {};
  } catch {
    return {};
  }
}

function writeDb(data, customDbPath) {
  const filePath = getDbPath(customDbPath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

function getGroupData(db, groupJid) {
  if (!db[groupJid]) {
    db[groupJid] = { active: null, ranking: {} };
  }
  if (!db[groupJid].ranking) {
    db[groupJid].ranking = {};
  }
  return db[groupJid];
}

export function criarBolao(groupJid, timeA, timeB, criadoPor, customDbPath) {
  const db = readDb(customDbPath);
  const group = getGroupData(db, groupJid);
  group.active = {
    timeA: String(timeA).trim(),
    timeB: String(timeB).trim(),
    criadoPor,
    criadoEm: Date.now(),
    palpites: {},
  };
  writeDb(db, customDbPath);
  return group.active;
}

export function registrarPalpite(groupJid, userId, userName, golsA, golsB, customDbPath) {
  const db = readDb(customDbPath);
  const group = getGroupData(db, groupJid);
  if (!group.active) {
    return { ok: false, error: "Não há bolão aberto neste grupo." };
  }
  group.active.palpites[userId] = {
    userId,
    userName: userName || userId.split("@")[0],
    golsA: Number(golsA),
    golsB: Number(golsB),
  };
  writeDb(db, customDbPath);
  return { ok: true, bolao: group.active };
}

function getOutcome(a, b) {
  if (a > b) return "A";
  if (b > a) return "B";
  return "E";
}

export function fecharBolao(groupJid, golsA, golsB, customDbPath) {
  const db = readDb(customDbPath);
  const group = getGroupData(db, groupJid);
  if (!group.active) {
    return { ok: false, error: "Não há bolão aberto neste grupo." };
  }

  const finalA = Number(golsA);
  const finalB = Number(golsB);
  const finalOutcome = getOutcome(finalA, finalB);
  const winners = [];

  for (const palpite of Object.values(group.active.palpites || {})) {
    let pts = 0;
    if (palpite.golsA === finalA && palpite.golsB === finalB) {
      pts = 3;
    } else if (getOutcome(palpite.golsA, palpite.golsB) === finalOutcome) {
      pts = 1;
    }

    if (pts > 0) {
      if (!group.ranking[palpite.userId]) {
        group.ranking[palpite.userId] = {
          userId: palpite.userId,
          userName: palpite.userName,
          pontos: 0,
        };
      }
      group.ranking[palpite.userId].userName = palpite.userName;
      group.ranking[palpite.userId].pontos += pts;
      winners.push({ ...palpite, pts });
    }
  }

  const closed = group.active;
  group.active = null;
  writeDb(db, customDbPath);

  const ranking = Object.values(group.ranking).sort((a, b) => b.pontos - a.pontos);
  return { ok: true, closed, finalA, finalB, winners, ranking };
}

export function obterBolaoAtual(groupJid, customDbPath) {
  const db = readDb(customDbPath);
  return db[groupJid]?.active || null;
}

export function obterRankingBolao(groupJid, customDbPath) {
  const db = readDb(customDbPath);
  const ranking = db[groupJid]?.ranking || {};
  return Object.values(ranking).sort((a, b) => b.pontos - a.pontos);
}

// ── Bolão automático da rodada ───────────────────────────────────────────
// Reusa o mesmo bolao.json e o mesmo ranking do bolão manual (group.active
// continua sendo o manual; o automático vive em group.auto). Ativação é por
// grupo, pelo admin (!bolao auto 1): sem grupo ativado, nada dispara.
// Toda abertura/anúncio/crédito reivindica o slot em disco ANTES de enviar
// ou creditar — restart no meio nunca duplica mensagem nem prêmio.
export const PREMIOS_BOLAO_AUTO = {
  exato: { pts: 3, xp: 30, moedas: 50 },
  resultado: { pts: 1, xp: 10, moedas: 20 },
};

function getAuto(group) {
  if (!group.auto) {
    group.auto = { enabled: false, liga: "brasileirao", rodada: null, ultimaRodadaId: null, claims: {}, creditos: {} };
  }
  group.auto.claims = group.auto.claims || {};
  group.auto.creditos = group.auto.creditos || {};
  return group.auto;
}

export function obterAutoBolao(groupJid, customDbPath) {
  const db = readDb(customDbPath);
  const group = db[groupJid];
  if (!group?.auto) return { enabled: false, liga: "brasileirao", rodada: null };
  return group.auto;
}

export function definirAutoBolao(groupJid, { enabled, liga } = {}, customDbPath) {
  const db = readDb(customDbPath);
  const group = getGroupData(db, groupJid);
  const auto = getAuto(group);
  if (typeof enabled === "boolean") auto.enabled = enabled;
  if (liga) auto.liga = liga;
  writeDb(db, customDbPath);
  return auto;
}

// Grupos que o scheduler precisa olhar: auto ligado ou rodada aberta
// (desligar o auto não cancela a rodada já aberta: ela pontua e encerra).
export function listarGruposBolaoAuto(customDbPath) {
  const db = readDb(customDbPath);
  return Object.entries(db)
    .filter(([, g]) => g?.auto && (g.auto.enabled || g.auto.rodada))
    .map(([groupJid, g]) => ({ groupJid, auto: g.auto }));
}

// Abre a rodada reivindicando em disco antes do anúncio. Retorna a rodada
// aberta, ou null se já era a rodada atual/última (idempotente).
export function abrirRodadaAuto(groupJid, rodada, customDbPath) {
  const db = readDb(customDbPath);
  const group = getGroupData(db, groupJid);
  const auto = getAuto(group);
  if (!auto.enabled) return null;
  if (auto.rodada) return null;
  if (auto.ultimaRodadaId === rodada.id) return null;
  auto.rodada = {
    ...rodada,
    abertaEm: Date.now(),
    jogos: rodada.jogos.map((j) => ({ ...j, palpites: {}, pontuado: false, anulado: false })),
  };
  auto.ultimaRodadaId = rodada.id;
  auto.claims[`abertura:${rodada.id}`] = { claimedAt: new Date().toISOString() };
  writeDb(db, customDbPath);
  return auto.rodada;
}

export function registrarPalpiteAuto(groupJid, indice, userId, userName, golsA, golsB, customDbPath) {
  const db = readDb(customDbPath);
  const group = getGroupData(db, groupJid);
  const rodada = group.auto?.rodada;
  if (!rodada) return { ok: false, error: "Não há rodada automática aberta neste grupo." };
  const jogo = rodada.jogos[Number(indice) - 1];
  if (!jogo) {
    return { ok: false, error: `Jogo ${indice} não existe nesta rodada (são ${rodada.jogos.length}). Veja a lista no comando do bolão.` };
  }
  if (Date.now() >= new Date(jogo.date).getTime()) {
    return { ok: false, error: `Palpites de ${jogo.home} x ${jogo.away} já fecharam (o jogo começou).` };
  }
  jogo.palpites[userId] = {
    userId,
    userName: userName || String(userId).split("@")[0],
    golsA: Number(golsA),
    golsB: Number(golsB),
  };
  writeDb(db, customDbPath);
  return { ok: true, jogo, rodada };
}

// Pontua um jogo encerrado (uma única vez) e soma no ranking do grupo.
export function pontuarJogoAuto(groupJid, eventId, finalA, finalB, { anulado = false } = {}, customDbPath) {
  const db = readDb(customDbPath);
  const group = getGroupData(db, groupJid);
  const rodada = group.auto?.rodada;
  if (!rodada) return { ok: false, error: "Sem rodada aberta." };
  const jogo = rodada.jogos.find((j) => String(j.eventId) === String(eventId));
  if (!jogo) return { ok: false, error: "Jogo fora da rodada." };
  if (jogo.pontuado) return { ok: true, jaPontuado: true, jogo, winners: [], rodada };

  const winners = [];
  if (!anulado) {
    const finalOutcome = getOutcome(Number(finalA), Number(finalB));
    for (const palpite of Object.values(jogo.palpites || {})) {
      let premio = null;
      if (palpite.golsA === Number(finalA) && palpite.golsB === Number(finalB)) {
        premio = PREMIOS_BOLAO_AUTO.exato;
      } else if (getOutcome(palpite.golsA, palpite.golsB) === finalOutcome) {
        premio = PREMIOS_BOLAO_AUTO.resultado;
      }
      if (!premio) continue;
      if (!group.ranking[palpite.userId]) {
        group.ranking[palpite.userId] = { userId: palpite.userId, userName: palpite.userName, pontos: 0 };
      }
      group.ranking[palpite.userId].userName = palpite.userName;
      group.ranking[palpite.userId].pontos += premio.pts;
      winners.push({ ...palpite, ...premio });
    }
  }
  jogo.pontuado = true;
  jogo.anulado = Boolean(anulado);
  jogo.finalA = anulado ? null : Number(finalA);
  jogo.finalB = anulado ? null : Number(finalB);
  jogo.winners = winners;
  writeDb(db, customDbPath);
  const completa = rodada.jogos.every((j) => j.pontuado);
  return { ok: true, jogo, winners, rodada, completa };
}

// Placar da rodada (soma de pontos dos jogos já pontuados).
export function placarRodadaAuto(rodada) {
  const soma = {};
  for (const jogo of rodada?.jogos || []) {
    for (const w of jogo.winners || []) {
      if (!soma[w.userId]) soma[w.userId] = { userId: w.userId, userName: w.userName, pontos: 0 };
      soma[w.userId].pontos += w.pts;
    }
  }
  return Object.values(soma).sort((a, b) => b.pontos - a.pontos);
}

// Claim genérico de anúncio (abertura/fim): true só na primeira vez.
export function reivindicarAnuncioBolao(groupJid, chave, customDbPath) {
  const db = readDb(customDbPath);
  const group = getGroupData(db, groupJid);
  const auto = getAuto(group);
  if (auto.claims[chave]) return false;
  auto.claims[chave] = { claimedAt: new Date().toISOString() };
  writeDb(db, customDbPath);
  return true;
}

// Claim de crédito XP/moedas por jogo+usuário, antes de creditar.
export function reivindicarCreditoBolao(groupJid, eventId, userId, customDbPath) {
  const db = readDb(customDbPath);
  const group = getGroupData(db, groupJid);
  const auto = getAuto(group);
  const chave = `${eventId}:${userId}`;
  if (auto.creditos[chave]) return false;
  auto.creditos[chave] = { claimedAt: new Date().toISOString() };
  writeDb(db, customDbPath);
  return true;
}

export function concluirRodadaAuto(groupJid, customDbPath) {
  const db = readDb(customDbPath);
  const group = getGroupData(db, groupJid);
  const auto = getAuto(group);
  const rodada = auto.rodada;
  if (rodada) {
    auto.ultimaRodada = { id: rodada.id, concluidaEm: Date.now(), placar: placarRodadaAuto(rodada) };
    auto.rodada = null;
    writeDb(db, customDbPath);
  }
  return rodada;
}
