import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";
import { loadEco, saveEco, conta } from "../../services/economiaClub.js";
import { claimDailyFutGamer, ehGrupoFutGamer } from "../../services/futgamer.js";
export default { name:"daily", description:"Recompensa diária de moedas", commands:["daily","diario","recompensa"], usage:`${PREFIX}daily`,
 handle: async ({remoteJid,userLid,sendReply,webMessage})=>{
  if (ehGrupoFutGamer(remoteJid)) {
    const resultado = claimDailyFutGamer(userLid, webMessage?.pushName || "");
    if (resultado.jaPegou) return sendReply("🎁 Você já pegou sua recompensa FutGamer de hoje! Volta amanhã.");
    return sendReply(`🎁 *Recompensa diária FutGamer!*\n🪙 +${resultado.valor} moedas\n👛 Saldo FutGamer: *${resultado.moedas}*`);
  }
  const d=loadEco(); const c=conta(d,onlyNumbers(userLid)); const hoje=new Date().toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"});
  if(c.ultimoDaily===hoje) return sendReply("🎁 Você já pegou sua recompensa de hoje! Volta amanhã.");
  const valor=50+Math.floor(Math.random()*101); c.moedas+=valor; c.ultimoDaily=hoje; saveEco(d);
  await sendReply(`🎁 *Recompensa diária!*\n🪙 +${valor} moedas\n👛 Saldo: *${c.moedas}*`);} };
