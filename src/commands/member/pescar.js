import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";
import { loadEco, saveEco, conta } from "../../services/economiaClub.js";
const peixes=[["🐟 Lambari",5],["🐠 Tilápia",15],["🐡 Baiacu",25],["🦐 Camarão",35],["🦀 Caranguejo",45],["🐙 Polvo",70],["🦈 Tubarão",150],["👢 Bota velha",0],["💎 Tesouro do fundo do mar",300]];
export default { name:"pescar", description:"Pesque e ganhe moedas (1x por hora)", commands:["pescar","pesca"], usage:`${PREFIX}pescar`,
 handle: async ({userLid,sendReply})=>{ const d=loadEco(); const c=conta(d,onlyNumbers(userLid)); const agora=Date.now();
 if(agora-(c.ultimaPesca||0)<3600000) return sendReply("🎣 Calma, pescador! Só pode pescar 1x por hora.");
 const r=Math.random(); const p=r<0.02?peixes[8]:peixes[Math.floor(Math.random()*8)];
 c.moedas+=p[1]; c.ultimaPesca=agora; saveEco(d);
 await sendReply(`🎣 Você pescou: *${p[0]}*\n🪙 +${p[1]} moedas • 👛 Saldo: *${c.moedas}*`);} };
