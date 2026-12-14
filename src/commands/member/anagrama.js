import { PREFIX } from "../../config.js";
const palavras=["casal","praia","salvador","jornal","ficha","clube","desejo","quimica","festa","brinde","encontro","liberal","marina","farol","itapua"];
export default {name:"anagrama",description:"Desembaralha a palavra",commands:["anagrama"],usage:`${PREFIX}anagrama`,
handle:async({sendReply})=>{const p=palavras[Math.floor(Math.random()*palavras.length)];
const embaralhada=p.split("").sort(()=>Math.random()-0.5).join("").toUpperCase();
await sendReply(`🔤 *ANAGRAMA DO CLUB*\n\nDesembaralha: *${embaralhada}*\n\nPrimeiro a acertar no grupo ganha moral! 🏆`);}};
