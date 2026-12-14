import fs from "node:fs"; import { PREFIX } from "../../config.js"; import { onlyNumbers } from "../../utils/index.js";
const DB="database/bios.json"; const load=()=>{try{return JSON.parse(fs.readFileSync(DB,"utf-8"))}catch{return{}}};
export default {name:"bio",description:"Sua frase no Club",commands:["bio","minhabio"],usage:`${PREFIX}bio tua frase`,
handle:async({fullArgs,userLid,sendReply})=>{const id=onlyNumbers(userLid);const d=load();
if(!fullArgs)return sendReply(d[id]?`✨ *Tua bio:* ${d[id]}`:`✨ Sem bio ainda. Coloca com *${PREFIX}bio tua frase*`);
d[id]=fullArgs.slice(0,120);fs.writeFileSync(DB,JSON.stringify(d,null,2));await sendReply("✨ Bio salva!");}};
