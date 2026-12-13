import fs from "node:fs";
import path from "node:path";
import { PREFIX } from "../../config.js";

export default {
  name: "sorteio",
  description: "Sorteia um membro entre os confirmados do Praiou",
  commands: ["sorteio", "sortear"],
  usage: `${PREFIX}sorteio`,
  handle: async ({ sendReply }) => {
    let dados = {};
    try { dados = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "database/praiou-presenca.json"), "utf-8")); } catch {}
    const ids = Object.keys(dados);
    if (!ids.length) return sendReply(`🎲 Ninguém confirmou ainda. Manda *${PREFIX}praiou confirmar* primeiro!`);
    const vencedor = ids[Math.floor(Math.random() * ids.length)];
    await sendReply(`🎲 *SORTEIO DO CLUB*\n\nEntre ${ids.length} confirmado(s), o sorteado foi: @${vencedor} 🎉`);
  },
};
