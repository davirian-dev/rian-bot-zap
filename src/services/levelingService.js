import fs from "node:fs";
import path from "node:path";
const DB = path.resolve(process.cwd(), "database/leveling.json");
export function loadLeveling() { try { return JSON.parse(fs.readFileSync(DB, "utf-8")); } catch { return { enabled: {}, users: {} }; } }
export function saveLeveling(d) { fs.writeFileSync(DB, JSON.stringify(d, null, 2)); }
export function xpParaNivel(n) { return Math.round(100 * Math.pow(1.5, n - 1)); }
export function nivelDe(xp) { let n = 1, acc = 0; while (xp >= acc + xpParaNivel(n)) { acc += xpParaNivel(n); n++; } return { nivel: n, atual: xp - acc, falta: xpParaNivel(n) - (xp - acc) }; }
