import { PREFIX } from "../../config.js";
export default {name:"checkativo",description:"Ativos e inativos do grupo",commands:["checkativo","ativos"],usage:`${PREFIX}checkativo`,
handle:async({socket,remoteJid,sendReply})=>{try{const fs=await import("node:fs");const ativ=JSON.parse(fs.readFileSync("database/atividade-membros.json","utf-8"));
const {participants}=await socket.groupMetadata(remoteJid);const agora=Date.now();let ativos=0,inativos=[];
for(const p of participants){const reg=Object.values(ativ).find(a=>a&&(a.jid===p.id||a.lid===p.id));const ult=reg?.ultimaMensagem||reg?.ultimoAcesso||0;
if(agora-ult<7*86400000)ativos++;else inativos.push(p.id);}
await sendReply(`📊 *CHECK ATIVO*\n🟢 Ativos (7 dias): *${ativos}*\n👀 Inativos: *${inativos.length}* de ${participants.length} membros`);}catch(e){await sendReply("📊 Não consegui ler a atividade agora.");}}};
