import { PREFIX } from "../../config.js";
export default {name:"cep",description:"Consulta CEP ou DDD",commands:["cep","ddd"],usage:`${PREFIX}cep 40000000`,
handle:async({fullArgs,command,sendReply})=>{const q=(fullArgs||"").replace(/\D/g,"");if(!q)return sendReply(`📍 Usa: *${PREFIX}${command} número*`);
try{const url=command==="ddd"?`https://brasilapi.com.br/api/ddd/v1/${q}`:`https://viacep.com.br/ws/${q}/json/`;
const r=await fetch(url);const d=await r.json();
if(command==="ddd")return sendReply(`📞 DDD *${q}* — ${d.state}\n${(d.cities||[]).slice(0,10).join(", ")}`);
if(d.erro)return sendReply("📍 CEP não encontrado.");
await sendReply(`📍 *${d.cep}*\n${d.logradouro||""} ${d.bairro||""}\n${d.localidade}/${d.uf}`);}catch{await sendReply("📍 Não consegui consultar agora.");}}};
