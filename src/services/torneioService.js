import fs from "node:fs";
import path from "node:path";
import { DATABASE_DIR } from "../config.js";

function getDbPath(customDbPath) {
  return customDbPath || path.join(DATABASE_DIR, "torneios.json");
}

function readDb(customDbPath) {
  const filePath = getDbPath(customDbPath);
  if (!fs.existsSync(filePath)) return {};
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

function isFreeFee(taxa) {
  const norm = String(taxa || "").trim().toLowerCase();
  return !norm || norm === "gratis" || norm === "grátis" || norm === "0" || norm === "r$0";
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildMatches(players, startId = 1) {
  const matches = [];
  let id = startId;
  for (let i = 0; i < players.length; i += 2) {
    const playerA = players[i];
    const playerB = players[i + 1] || null;
    matches.push({
      id: id++,
      playerA,
      playerB,
      golsA: null,
      golsB: null,
      winner: playerB ? null : playerA,
      bye: !playerB,
    });
  }
  return matches;
}

export function formatarNomeFase(qtdPartidas) {
  if (qtdPartidas === 1) return "FINAL 🏆";
  if (qtdPartidas === 2) return "SEMIFINAL";
  if (qtdPartidas === 4) return "QUARTAS DE FINAL";
  if (qtdPartidas === 8) return "OITAVAS DE FINAL";
  return `FASE (${qtdPartidas} jogos)`;
}

export function criarTorneio(groupJid, { nome, vagas, taxa, criadoPor }, customDbPath) {
  const db = readDb(customDbPath);
  const totalVagas = Math.max(2, Math.min(32, Number(vagas) || 8));
  const taxaStr = String(taxa || "Grátis").trim() || "Grátis";

  const torneio = {
    nome: String(nome || "Campeonato").trim(),
    vagas: totalVagas,
    taxa: taxaStr,
    gratis: isFreeFee(taxaStr),
    criadoPor,
    criadoEm: Date.now(),
    status: "inscricoes",
    inscritos: [],
    fases: [],
    faseAtual: 0,
    campeao: null,
  };

  db[groupJid] = torneio;
  writeDb(db, customDbPath);
  return torneio;
}

export function entrarTorneio(groupJid, { userId, nick }, customDbPath) {
  const db = readDb(customDbPath);
  const torneio = db[groupJid];
  if (!torneio) {
    return { ok: false, error: "Não há torneio ativo neste grupo." };
  }
  if (torneio.status !== "inscricoes") {
    return { ok: false, error: "As inscrições deste torneio já foram encerradas." };
  }
  if (torneio.inscritos.some((p) => p.userId === userId)) {
    return { ok: false, error: "Você já está inscrito neste torneio." };
  }
  if (torneio.inscritos.length >= torneio.vagas) {
    return { ok: false, error: "Todas as vagas já foram preenchidas!" };
  }

  const player = {
    userId,
    nick: String(nick || userId.split("@")[0]).trim(),
    status: torneio.gratis ? "pago" : "pendente",
  };
  torneio.inscritos.push(player);
  writeDb(db, customDbPath);
  return { ok: true, player, torneio };
}

export function sairTorneio(groupJid, userId, customDbPath) {
  const db = readDb(customDbPath);
  const torneio = db[groupJid];
  if (!torneio) {
    return { ok: false, error: "Não há torneio ativo neste grupo." };
  }
  if (torneio.status !== "inscricoes") {
    return { ok: false, error: "Não é possível sair após o sorteio das chaves." };
  }
  const before = torneio.inscritos.length;
  torneio.inscritos = torneio.inscritos.filter((p) => p.userId !== userId);
  if (torneio.inscritos.length === before) {
    return { ok: false, error: "Você não está inscrito neste torneio." };
  }
  writeDb(db, customDbPath);
  return { ok: true, torneio };
}

export function confirmarPagamento(groupJid, targetUserId, customDbPath) {
  const db = readDb(customDbPath);
  const torneio = db[groupJid];
  if (!torneio) {
    return { ok: false, error: "Não há torneio ativo neste grupo." };
  }
  const player = torneio.inscritos.find((p) => p.userId === targetUserId);
  if (!player) {
    return { ok: false, error: "Jogador não encontrado na lista de inscritos." };
  }
  player.status = "pago";
  writeDb(db, customDbPath);
  return { ok: true, player, torneio };
}

export function sortearChaves(groupJid, customDbPath) {
  const db = readDb(customDbPath);
  const torneio = db[groupJid];
  if (!torneio) {
    return { ok: false, error: "Não há torneio ativo neste grupo." };
  }
  const confirmados = torneio.inscritos.filter((p) => p.status === "pago");
  if (confirmados.length < 2) {
    return {
      ok: false,
      error: `É preciso pelo menos 2 jogadores confirmados (pagos) para sortear. Confirmados agora: ${confirmados.length}.`,
    };
  }

  const shuffled = shuffle(confirmados);
  const matches = buildMatches(shuffled, 1);

  torneio.status = "em_andamento";
  torneio.faseAtual = 1;
  torneio.fases = [
    {
      numero: 1,
      nome: formatarNomeFase(matches.length),
      matches,
    },
  ];

  writeDb(db, customDbPath);
  return { ok: true, torneio };
}

export function registrarPlacar(groupJid, matchNumber, golsA, golsB, customDbPath) {
  const db = readDb(customDbPath);
  const torneio = db[groupJid];
  if (!torneio || torneio.status !== "em_andamento") {
    return { ok: false, error: "Não há torneio em andamento neste grupo." };
  }

  const a = Number(golsA);
  const b = Number(golsB);
  if (Number.isNaN(a) || Number.isNaN(b) || a < 0 || b < 0) {
    return { ok: false, error: "Placar inválido." };
  }
  if (a === b) {
    return {
      ok: false,
      error: "Mata-mata não pode terminar empatado! Informe o placar com pênaltis/desempate.",
    };
  }

  const fase = torneio.fases.find((f) => f.numero === torneio.faseAtual);
  if (!fase) {
    return { ok: false, error: "Fase atual não encontrada." };
  }

  const match = fase.matches.find((m) => m.id === Number(matchNumber));
  if (!match) {
    return { ok: false, error: `Jogo #${matchNumber} não encontrado na fase atual.` };
  }
  if (match.bye) {
    return { ok: false, error: `Jogo #${matchNumber} é BYE (avanço automático).` };
  }

  match.golsA = a;
  match.golsB = b;
  match.winner = a > b ? match.playerA : match.playerB;

  const allDone = fase.matches.every((m) => Boolean(m.winner));
  if (!allDone) {
    writeDb(db, customDbPath);
    return { ok: true, finished: false, nextPhaseCreated: false, match, torneio };
  }

  if (fase.matches.length === 1) {
    torneio.status = "finalizado";
    torneio.campeao = match.winner;
    writeDb(db, customDbPath);
    return { ok: true, finished: true, campeao: match.winner, match, torneio };
  }

  const winners = fase.matches.map((m) => m.winner);
  const nextMatches = buildMatches(winners, 1);
  torneio.faseAtual += 1;
  torneio.fases.push({
    numero: torneio.faseAtual,
    nome: formatarNomeFase(nextMatches.length),
    matches: nextMatches,
  });

  writeDb(db, customDbPath);
  return { ok: true, finished: false, nextPhaseCreated: true, match, torneio };
}

export function obterTorneio(groupJid, customDbPath) {
  const db = readDb(customDbPath);
  return db[groupJid] || null;
}

export function encerrarTorneio(groupJid, customDbPath) {
  const db = readDb(customDbPath);
  if (!db[groupJid]) return false;
  delete db[groupJid];
  writeDb(db, customDbPath);
  return true;
}
