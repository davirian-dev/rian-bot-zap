import { PREFIX } from "../../config.js";
export default {name:"dolarhoje",description:"Cotação dólar e euro",commands:["dolarhoje","dolar","eurohoje","cotacao"],usage:`${PREFIX}dolarhoje`,
handle:async({sendReply})=>{try{const r=await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL");const d=await r.json();
await sendReply(`💵 *COTAÇÃO AGORA*\n🇺🇸 Dólar: *R$ ${Number(d.USDBRL.bid).toFixed(2)}* (${d.USDBRL.pctChange}%)\n🇪🇺 Euro: *R$ ${Number(d.EURBRL.bid).toFixed(2)}* (${d.EURBRL.pctChange}%)`);}catch{await sendReply("💵 Não consegui pegar a cotação agora.");}}};
