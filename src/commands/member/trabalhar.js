import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";
import { loadEco, saveEco, conta } from "../../services/economiaClub.js";
const TRABALHOS = ["ajudou na triagem","organizou o Praiou","fez a capa do Jornal","recebeu os novatos","limpou o grupo","montou a playlist da festa"];
export default {
  name: "trabalhar",
  description: "Trabalha e ganha moedas do Club (1x por hora)",
  commands: ["trabalhar", "trampo"],
  usage: `${PREFIX}trabalhar`,
  handle: async ({ userLid, sendReply }) => {
    const d = loadEco(); const c = conta(d, onlyNumbers(userLid));
    const falta = 3600000 - (Date.now() - c.ultimoTrabalho);
    if (falta > 0) return sendReply(`⏳ Descansa! Volta em ${Math.ceil(falta/60000)} min pra trabalhar de novo.`);
    const ganho = 10 + Math.floor(Math.random() * 41);
    c.moedas += ganho; c.ultimoTrabalho = Date.now(); saveEco(d);
    await sendReply(`💼 Você ${TRABALHOS[Math.floor(Math.random()*TRABALHOS.length)]} e ganhou *${ganho} moedas* 🪙\nSaldo: *${c.moedas}*`);
  },
};
