import fs from "node:fs";
import { PREFIX } from "../../config.js";
const DB="database/notas-grupo.json";
const load=()=>{try{return JSON.parse(fs.readFileSync(DB,"utf-8"))}catch{return{}}};
export default { name:"nota", description:"Notas fixas do grupo", commands:["nota","notas"], usage:`${PREFIX}nota [texto]`,
 handle: async ({fullArgs,remoteJid,sendReply})=>{ const d=load(); const lista=d[remoteJid]||[];
 if(!fullArgs){ if(!lista.length) return sendReply(`📌 Nenhuma nota neste grupo. Salva com *${PREFIX}nota texto*`);
   return sendReply("📌 *NOTAS DO GRUPO*\n\n"+lista.map((n,i)=>`${i+1}. ${n}`).join("\n")); }
 if(fullArgs.toLowerCase()==="limpar"){ d[remoteJid]=[]; fs.writeFileSync(DB,JSON.stringify(d,null,2)); return sendReply("🧹 Notas apagadas."); }
 lista.push(fullArgs.slice(0,200)); d[remoteJid]=lista.slice(-20); fs.writeFileSync(DB,JSON.stringify(d,null,2));
 await sendReply("📌 Nota salva! Vê todas com *"+PREFIX+"nota*");} };
