import fs from "node:fs"; import { PREFIX } from "../../config.js";
export default {name:"banghost",description:"Lista fantasmas do grupo",commands:["banghost","fantasmas"],usage:`${PREFIX}banghost`,
handle:async({socket,remoteJid,sendReply})=>{try{const ativ=JSON.parse(fs.readFileSync("database/atividade-membros.json","utf-8"));
const ativos=new Set(Object.values(ativ).flatMap(a=>[a?.jid,a?.lid].filter(Boolean)));
const {participants}=await socket.groupMetadata(remoteJid);
const fantasmas=participants.filter(p=>!ativos.has(p.id)&&!p.admin);
await sendReply(`👻 *FANTASMAS DO GRUPO*\n${fantasmas.length} de ${participants.length} nunca falaram (sem registro).\n\nNão removo sozinho — tu decide quem sai.`);}
catch{await sendReply("👻 Não consegui conferir agora.");}}};
