import { PREFIX } from "../../config.js";
export default { name:"ship", description:"Compatibilidade entre dois membros", commands:["ship","compatibilidade"], usage:`${PREFIX}ship @pessoa1 @pessoa2`,
 handle: async ({mentionedJids,sendReply})=>{ const m=mentionedJids||[];
 if(m.length<2) return sendReply(`💘 Marca duas pessoas: *${PREFIX}ship @ele @ela*`);
 const chave=[...m].sort().join("|"); let h=0; for(const ch of chave) h=(h*31+ch.charCodeAt(0))%101;
 const barra="█".repeat(Math.round(h/10))+"░".repeat(10-Math.round(h/10));
 const frase=h>=90?"🔥 Casalzaum nato!":h>=70?"😍 Tem química!":h>=50?"👀 Pode rolar...":h>=30?"🤔 Só amizade mesmo":"🧊 Nem o Jornal salva";
 await sendReply(`💘 *SHIP DO CLUB*\n@${m[0].split("@")[0]} ❤️ @${m[1].split("@")[0]}\n${barra} *${h}%*\n${frase}`,m);} };
