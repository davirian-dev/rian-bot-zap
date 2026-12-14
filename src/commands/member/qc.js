import { PREFIX } from "../../config.js";
export default {name:"qc",description:"Citação estilo conversa",commands:["qc","citacao"],usage:`${PREFIX}qc texto`,
handle:async({fullArgs,sendReply})=>{if(!fullArgs)return sendReply(`💬 Usa: *${PREFIX}qc tua frase*`);
await sendReply(`╭─────────────────╮\n💬 “${fullArgs.slice(0,200)}”\n╰─────────────────╯`);}};
