import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { onlyNumbers } from "../utils/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OPTOUT_DB = path.resolve(__dirname, "../../database/jogos-optout.json");

function loadOptOutSet() {
  try {
    if (fs.existsSync(OPTOUT_DB)) {
      const parsed = JSON.parse(fs.readFileSync(OPTOUT_DB, "utf-8") || "[]");
      if (Array.isArray(parsed)) return new Set(parsed);
    }
  } catch (_) {}
  return new Set();
}

function saveOptOutSet(set) {
  fs.mkdirSync(path.dirname(OPTOUT_DB), { recursive: true });
  fs.writeFileSync(OPTOUT_DB, JSON.stringify([...set], null, 2), "utf-8");
}

export function isOptedOutFromGames(jidOrDigits) {
  const digits = onlyNumbers(jidOrDigits || "");
  if (!digits) return false;
  return loadOptOutSet().has(digits);
}

export function setGameOptOut(jidOrDigits, optOut) {
  const digits = onlyNumbers(jidOrDigits || "");
  if (!digits) return false;
  const set = loadOptOutSet();
  if (optOut) {
    set.add(digits);
  } else {
    set.delete(digits);
  }
  saveOptOutSet(set);
  return optOut;
}
