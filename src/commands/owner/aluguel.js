import fs from "node:fs"; import { PREFIX } from "../../config.js";
const DB="database/alugueis.json"; const load=()=>{try{return JSON.parse(fs.readFileSync(DB,"utf-8"))}catch{return{}}};
const save=d=>fs.writeFileSync(DB,JSON.stringify(d,null,2));
export default {name:"aluguel",description:"Controle de aluguel do bot por grupo",commands:["aluguel","alugar"],usage:`${PREFIX}aluguel <dias|status|remover>`,
handle:async({args,remoteJid,sendReply})=>{const d=load();const acao=(args[0]||"status").toLowerCase();
if(acao==="status"){const a=d[remoteJid];if(!a)return sendReply("🔓 Grupo sem aluguel registrado (livre).");
const dias=Math.ceil((a.expiraEm-Date.now())/86400000);
return sendReply(dias>0?`✅ Aluguel ativo — faltam *${dias} dia(s)*\n📅 Vence em ${new Date(a.expiraEm).toLocaleDateString("pt-BR")}`:"⛔ Aluguel vencido.");}
if(acao==="remover"){delete d[remoteJid];save(d);return sendReply("🔓 Aluguel removido, grupo livre.");}
const dias=parseInt(acao);if(!dias||dias<1)return sendReply(`💰 Usa: *${PREFIX}aluguel 30* (dias), *${PREFIX}aluguel status*, *${PREFIX}aluguel remover*`);
const base=Math.max(Date.now(),d[remoteJid]?.expiraEm||0);
d[remoteJid]={expiraEm:base+dias*86400000,ativadoEm:Date.now()};save(d);
await sendReply(`✅ Aluguel ativado por *${dias} dia(s)*\n📅 Vence em ${new Date(d[remoteJid].expiraEm).toLocaleDateString("pt-BR")}`);}};
