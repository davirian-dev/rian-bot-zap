import fs from "node:fs";
import path from "node:path";
import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";

const DB = path.resolve(process.cwd(), "database/praiou-presenca.json");
function load() { try { return JSON.parse(fs.readFileSync(DB, "utf-8")); } catch { return {}; } }
function save(d) { fs.writeFileSync(DB, JSON.stringify(d, null, 2)); }

export default {
  name: "praiou",
  description: "Praiou do Club: data, contagem e confirmação de presença",
  commands: ["praiou", "praia"],
  usage: `${PREFIX}praiou confirmar`,
  handle: async ({ fullArgs, userLid, sendReply }) => {
    const hoje = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
    const alvo = new Date(2026, 11, 20);
    const dias = Math.ceil((alvo - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 86400000);
    const dados = load();
    const id = onlyNumbers(userLid);
    if ((fullArgs || "").toLowerCase().includes("confirm")) {
      dados[id] = { confirmadoEm: new Date().toISOString() };
      save(dados);
    }
    const total = Object.keys(dados).length;
    await sendReply(
      `🏖️ *PRAIOU DO CLUB*\n\n📅 Domingo, 20/12/2026, às 14h
📍 Farol de Itapuã\n⏳ Faltam *${dias} dia(s)*\n✅ Confirmados: *${total}*\n\nPra confirmar presença: *${PREFIX}praiou confirmar*`
    );
  },
};
