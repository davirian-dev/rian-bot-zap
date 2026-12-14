import { PREFIX } from "../../config.js";
export default {name:"apresentar",description:"Se apresente pro grupo",commands:["apresentar","apresentacao"],usage:`${PREFIX}apresentar`,
handle:async({sendReply})=>sendReply(`🥂 *SE APRESENTA PRO CLUB!*\n\nResponde aqui:\n👤 Nome:\n💑 Casal ou solteiro(a):\n📍 Cidade:\n🔥 O que procura:\n📸 Foto (se quiser)\n\nDepois cria tua ficha com *${PREFIX}setperfil* pra aparecer no site!`)};
