import { PREFIX } from "../../config.js";
export default {name:"figuperfil",description:"Foto de perfil de quem marcar",commands:["figuperfil","fotoperfil"],usage:`${PREFIX}figuperfil @pessoa`,
handle:async({mentionedJids,socket,sendReply,sendImageFromUrl})=>{const alvo=(mentionedJids||[])[0];
if(!alvo)return sendReply(`📸 Marca alguém: *${PREFIX}figuperfil @pessoa*`);
try{const url=await socket.profilePictureUrl(alvo,"image");
if(sendImageFromUrl)await sendImageFromUrl(url,"📸 Foto de perfil");
else await socket.sendMessage(alvo,{image:{url}});}
catch{await sendReply("📸 Essa pessoa não tem foto pública.");}}};
