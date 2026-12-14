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
