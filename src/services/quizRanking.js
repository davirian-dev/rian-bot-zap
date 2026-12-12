import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { onlyNumbers } from "../utils/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const QUIZ_RANK_DB = path.resolve(__dirname, "../../database/quiz-ranking.json");

function getWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${weekNo}`;
}

function loadRanking() {
  try {
    if (fs.existsSync(QUIZ_RANK_DB)) {
      return JSON.parse(fs.readFileSync(QUIZ_RANK_DB, "utf-8") || "{}");
    }
  } catch (_) {}
  return {};
}

function saveRanking(data) {
  fs.mkdirSync(path.dirname(QUIZ_RANK_DB), { recursive: true });
  fs.writeFileSync(QUIZ_RANK_DB, JSON.stringify(data, null, 2), "utf-8");
}

export function addQuizPoint(groupJid, userJid, pushName = "") {
  if (!groupJid || !userJid) return 0;
  const digits = onlyNumbers(userJid);
  if (!digits) return 0;

  const week = getWeekKey();
  const db = loadRanking();

  if (!db[groupJid] || db[groupJid].week !== week) {
    db[groupJid] = { week, scores: {} };
  }

  const current = db[groupJid].scores[digits] || {
    jid: userJid,
    name: pushName || digits,
    points: 0,
  };

  current.jid = userJid;
  if (pushName) current.name = pushName;
  current.points += 1;

  db[groupJid].scores[digits] = current;
  saveRanking(db);
  return current.points;
}

export function getWeeklyQuizRanking(groupJid, limit = 10) {
  const week = getWeekKey();
  const db = loadRanking();
  const entry = db[groupJid];
  if (!entry || entry.week !== week || !entry.scores) {
    return [];
  }

  return Object.values(entry.scores)
    .filter((item) => item && item.points > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, limit);
}

/** Pontos e melhor posição do usuário no quiz da semana (todos os grupos) */
export function getUserQuizStats(digitsList = []) {
  const week = getWeekKey();
  const db = loadRanking();
  let points = 0;
  let bestPosition = null;
  for (const entry of Object.values(db)) {
    if (!entry || entry.week !== week || !entry.scores) continue;
    const ranking = Object.entries(entry.scores)
      .filter(([, item]) => item && item.points > 0)
      .sort((a, b) => b[1].points - a[1].points);
    ranking.forEach(([digits, item], idx) => {
      if (digitsList.includes(digits)) {
        points += item.points;
        if (bestPosition === null || idx + 1 < bestPosition) {
          bestPosition = idx + 1;
        }
      }
    });
  }
  return { points, bestPosition };
}
