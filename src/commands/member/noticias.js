import { PREFIX } from "../../config.js";
export default {name:"noticias",description:"Notícias do tema",commands:["noticias","noticia"],usage:`${PREFIX}noticias tema`,
handle:async({fullArgs,sendReply})=>{const tema=fullArgs||"Brasil";
try{const r=await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(tema)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`);
const xml=await r.text();const itens=[...xml.matchAll(/<item><title>(.*?)<\/title><link>(.*?)<\/link>/g)].slice(0,5);
if(!itens.length)return sendReply("📰 Nada encontrado pra esse tema.");
await sendReply(`📰 *NOTÍCIAS: ${tema}*\n\n`+itens.map((m,i)=>`${i+1}. ${m[1].replace(/<!\[CDATA\[|\]\]>/g,"")}`).join("\n"));}
catch{await sendReply("📰 Não consegui buscar agora.");}}};
