import { PREFIX } from "../../config.js";
export default {name:"operadora",description:"Descobre operadora pelo número",commands:["operadora"],usage:`${PREFIX}operadora 71999999999`,
handle:async({fullArgs,sendReply})=>{const q=(fullArgs||"").replace(/\D/g,"");if(q.length<10)return sendReply(`📱 Usa: *${PREFIX}operadora 71999999999*`);
try{const r=await fetch(`https://brasilapi.com.br/api/ddd/v1/${q.slice(-11,-9)}`);const d=await r.json();
await sendReply(`📱 Número *${q}*\n📍 DDD ${q.slice(-11,-9)} — ${d.state||""}\n⚠️ Operadora exata muda com portabilidade, não dá pra cravar só pelo número.`);}
catch{await sendReply("📱 Não consegui consultar.");}}};
