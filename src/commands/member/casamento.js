import fs from "node:fs"; import { PREFIX } from "../../config.js";
const DB="database/casamentos.json"; const load=()=>{try{return JSON.parse(fs.readFileSync(DB,"utf-8"))}catch{return{}}};
export default {name:"casamento",description:"Casa com alguém do grupo",commands:["casamento","casar"],usage:`${PREFIX}casamento @pessoa`,
handle:async({mentionedJids,userLid,sendReply,sendText})=>{const m=mentionedJids||[];const eu=userLid;
if(!m.length){const d=load();const par=d[eu];return sendReply(par?`💍 Você é casado(a) com @${par.split("@")[0]} no Club!`:`💍 Solteiro(a) no Club. Casa com *${PREFIX}casamento @pessoa*`,par?[par]:[]);}
const alvo=m[0];const d=load();d[eu]=alvo;d[alvo]=eu;fs.writeFileSync(DB,JSON.stringify(d,null,2));
await sendText(`💒 *CASAMENTO NO CLUB CASALZAUM* 💍\n\n@${eu.split("@")[0]} ❤️ @${alvo.split("@")[0]}\n\nDeclaro vocês casados perante o grupo! 🥂\nQue nunca falte química, respeito e Jornal pra contar a fofoca. 🗞️`,[eu,alvo]);}};
