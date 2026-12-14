import { PREFIX } from "../../config.js";
const palavras=["CASAL","PRAIA","CLUB","JORNAL","FESTA","BRINDE","DESEJO","FICHA"];
export default {name:"cacapalavras",description:"Caça-palavras do Club",commands:["cacapalavras","caca"],usage:`${PREFIX}cacapalavras`,
handle:async({sendReply})=>{const N=10;const grade=Array.from({length:N},()=>Array(N).fill(""));
const letras="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
for(const p of palavras){let ok=false;for(let t=0;t<50&&!ok;t++){const horiz=Math.random()<0.5;const x=Math.floor(Math.random()*(horiz?N-p.length+1:N));const y=Math.floor(Math.random()*(horiz?N:N-p.length+1));
let livre=true;for(let i=0;i<p.length;i++){const c=horiz?grade[y][x+i]:grade[y+i][x];if(c&&c!==p[i])livre=false;}
if(livre){for(let i=0;i<p.length;i++){if(horiz)grade[y][x+i]=p[i];else grade[y+i][x]=p[i];}ok=true;}}}
for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(!grade[y][x])grade[y][x]=letras[Math.floor(Math.random()*26)];
await sendReply("🔎 *CAÇA-PALAVRAS DO CLUB*\n\n```\n"+grade.map(l=>l.join(" ")).join("\n")+"\n```\n\nAcha: "+palavras.join(", "));}};
