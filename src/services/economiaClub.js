import fs from "node:fs";
import path from "node:path";
const DB = path.resolve(process.cwd(), "database/economia-club.json");
export function loadEco() { try { return JSON.parse(fs.readFileSync(DB, "utf-8")); } catch { return {}; } }
export function saveEco(d) { fs.writeFileSync(DB, JSON.stringify(d, null, 2)); }
export function conta(d, id) { if (!d[id]) d[id] = { moedas: 0, ultimoTrabalho: 0 }; return d[id]; }
