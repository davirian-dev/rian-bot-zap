import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerContatosGrupos } from "./groupMembersSaver.js";
import { infoLog } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB = path.resolve(__dirname, "../../database/leveling.json");

export async function syncRankingXp() {
  try {
    const token = process.env.ADMIN_API_TOKEN;
    if (!token) return;
    const data = JSON.parse(fs.readFileSync(DB, "utf-8"));
    const nomes = new Map();
    for (const c of lerContatosGrupos()) {
      const lid = String(c?.jid || "").split("@")[0];
      if (lid && c?.nome && !/^(Membro|Cliente)/.test(c.nome)) nomes.set(lid, c.nome);
      if (c?.fone && c?.nome && !/^(Membro|Cliente)/.test(c.nome)) nomes.set(String(c.fone), c.nome);
    }
    const top = Object.entries(data.users || {})
      .map(([id, u]) => ({ id, nome: nomes.get(id) || "Membro do Club", tipo: `Nível ${u.level || 1}`, cidade: "", total: u.xp || 0 }))
      .filter((x) => x.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
    const base = process.env.CLUB_CASALZAUM_ADMIN_API_URL || "https://clubcasalzaum.vercel.app";
    await fetch(`${base}/api/admin-data?dataset=ranking-xp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(top),
    });
    infoLog(`[RankingXP] sincronizado: ${top.length} membros`);
  } catch (_) {}
}

export function startRankingXpSync() {
  syncRankingXp();
  setInterval(syncRankingXp, 60 * 60 * 1000);
}
