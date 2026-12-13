import fs from "node:fs";
import path from "node:path";
import { PREFIX } from "../../config.js";
const DB = path.resolve(process.cwd(), "database/auto-respostas.json");
export default {
  name: "ensinar",
  description: "Ensina o bot a responder uma palavra",
  commands: ["ensinar", "auto-responder"],
  usage: `${PREFIX}ensinar praiou = Domingo 20/12 em Itapuã!`,
  handle: async ({ fullArgs, sendReply, sendErrorReply }) => {
    const [gatilho, ...resto] = (fullArgs || "").split("=");
    const resposta = resto.join("=").trim();
    if (!gatilho?.trim() || !resposta) return sendErrorReply(`Usa assim: ${PREFIX}ensinar praiou = Domingo 20/12 em Itapuã!`);
    let dados = {}; try { dados = JSON.parse(fs.readFileSync(DB, "utf-8")); } catch {}
    dados[gatilho.trim().toLowerCase()] = resposta;
    fs.writeFileSync(DB, JSON.stringify(dados, null, 2));
    await sendReply(`🧠 Aprendi! Quando alguém falar *"${gatilho.trim()}"* eu respondo: ${resposta}`);
  },
};
