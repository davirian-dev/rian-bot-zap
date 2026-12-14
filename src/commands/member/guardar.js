import fs from "node:fs"; import { PREFIX } from "../../config.js"; import { onlyNumbers } from "../../utils/index.js";
const DB="database/guardados.json"; const load=()=>{try{return JSON.parse(fs.readFileSync(DB,"utf-8"))}catch{return{}}};
export default {name:"guardar",description:"Guarda um recado pra lembrar depois",commands:["guardar","lembrar","meusguardados"],usage:`${PREFIX}guardar texto`,
handle:async({fullArgs,userLid,sendReply,command})=>{const id=onlyNumbers(userLid);const d=load();d[id]=d[id]||[];
if(command!=="guardar"||!fullArgs){if(!d[id].length)return sendReply(`🗂️ Nada guardado. Guarda com *${PREFIX}guardar texto*`);
return sendReply("🗂️ *TEUS GUARDADOS*\n\n"+d[id].map((g,i)=>`${i+1}. ${g}`).join("\n"));}
d[id].push(fullArgs.slice(0,200));d[id]=d[id].slice(-20);fs.writeFileSync(DB,JSON.stringify(d,null,2));await sendReply("🗂️ Guardado! Vê com *"+PREFIX+"lembrar*");}};
