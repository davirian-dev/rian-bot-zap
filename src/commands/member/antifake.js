import { PREFIX } from "../../config.js";
export default { name:"antifake", description:"Lista números estrangeiros/suspeitos do grupo", commands:["antifake"], usage:`${PREFIX}antifake`,
 handle: async ({socket,remoteJid,sendReply})=>{ const {participants}=await socket.groupMetadata(remoteJid);
 const suspeitos=participants.map(p=>p.id).filter(id=>id.endsWith("@s.whatsapp.net")&&!id.startsWith("55"));
 if(!suspeitos.length) return sendReply("🛡️ Nenhum número estrangeiro neste grupo. Tá limpo!");
 await sendReply(`🛡️ *ANTI-FAKE* — ${suspeitos.length} número(s) de fora do Brasil:\n\n`+suspeitos.map(id=>"• +"+id.split("@")[0]).join("\n")+"\n\nConfere se são membros de verdade ou fake.");} };
