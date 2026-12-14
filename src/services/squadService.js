import fs from "node:fs";
import path from "node:path";
import { DATABASE_DIR } from "../config.js";

function getDbPath(customDbPath) {
  return customDbPath || path.join(DATABASE_DIR, "squads.json");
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

export function criarSquad(groupJid, jogo, vagas, ownerId, ownerName, customDbPath) {
  const db = readDb(customDbPath);
  const totalVagas = Math.max(2, Math.min(20, Number(vagas) || 4));
  const squad = {
    jogo: String(jogo || "Squad").trim(),
    vagas: totalVagas,
    ownerId,
    membros: [{ userId: ownerId, userName: ownerName || ownerId.split("@")[0] }],
    criadoEm: Date.now(),
  };
  db[groupJid] = squad;
  writeDb(db, customDbPath);
  return squad;
}

export function entrarSquad(groupJid, userId, userName, customDbPath) {
  const db = readDb(customDbPath);
  const squad = db[groupJid];
  if (!squad) {
    return { ok: false, error: "Nenhum squad aberto no grupo." };
  }
  if (squad.membros.some((m) => m.userId === userId)) {
    return { ok: false, error: "Você já está neste squad." };
  }
  if (squad.membros.length >= squad.vagas) {
    return { ok: false, error: "Squad já está lotado!" };
  }
  squad.membros.push({ userId, userName: userName || userId.split("@")[0] });
  writeDb(db, customDbPath);
  return { ok: true, squad, full: squad.membros.length >= squad.vagas };
}

export function sairSquad(groupJid, userId, customDbPath) {
  const db = readDb(customDbPath);
  const squad = db[groupJid];
  if (!squad) {
    return { ok: false, error: "Nenhum squad aberto no grupo." };
  }
  const before = squad.membros.length;
  squad.membros = squad.membros.filter((m) => m.userId !== userId);
  if (squad.membros.length === before) {
    return { ok: false, error: "Você não está neste squad." };
  }
  writeDb(db, customDbPath);
  return { ok: true, squad };
}

export function obterSquad(groupJid, customDbPath) {
  const db = readDb(customDbPath);
  return db[groupJid] || null;
}

export function fecharSquad(groupJid, customDbPath) {
  const db = readDb(customDbPath);
  if (!db[groupJid]) return false;
  delete db[groupJid];
  writeDb(db, customDbPath);
  return true;
}
