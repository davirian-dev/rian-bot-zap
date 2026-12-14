import { PREFIX } from "../../config.js";
export default {name:"brasileirao",description:"Jogos do Brasileirão",commands:["brasileirao","futebol","partidas","ondepassa"],usage:`${PREFIX}brasileirao`,
handle:async({sendReply})=>{try{const r=await fetch("https://site.web.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard");const d=await r.json();
const ev=(d.events||[]).slice(0,10);if(!ev.length)return sendReply("⚽ Sem jogos do Brasileirão agora.");
const linhas=ev.map(e=>{const c=e.competitions[0];const t=c.competitors;const hora=new Date(e.date).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
return `• ${t[0].team.shortDisplayName} ${t[0].score||""} x ${t[1].score||""} ${t[1].team.shortDisplayName} — ${hora}`;});
await sendReply("⚽ *BRASILEIRÃO*\n\n"+linhas.join("\n"));}catch{await sendReply("⚽ Não consegui pegar os jogos agora.");}}};
