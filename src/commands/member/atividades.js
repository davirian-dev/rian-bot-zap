import fs from "node:fs"; import { PREFIX } from "../../config.js";
export default {name:"atividades",description:"Quem mais fala no grupo",commands:["atividades","atividade"],usage:`${PREFIX}atividades`,
handle:async({sendReply})=>{try{const ativ=JSON.parse(fs.readFileSync("database/atividade-membros.json","utf-8"));
const lista=Object.values(ativ).filter(a=>a&&(a.totalMensagens||a.total)).sort((a,b)=>(b.totalMensagens||b.total)-(a.totalMensagens||a.total)).slice(0,10);
await sendReply("📊 *MAIS ATIVOS DO CLUB*\n\n"+lista.map((a,i)=>`${i+1}. ${a.nome||"Membro"} — ${a.totalMensagens||a.total} msgs`).join("\n"));}
catch{await sendReply("📊 Sem dados de atividade agora.");}}};
