import { PREFIX } from "../../config.js";
const ideias=["🥂 Brindando com taças combinando","🌅 Pôr do sol na praia, costas pra câmera","🖤 Preto e dourado, clima art déco","🏖️ Farol de Itapuã ao fundo","💋 Beijo com luz neon verde","🕶️ Óculos escuros combinando","🌙 Lua cheia e silhueta do casal","🍾 Champagne estourando juntos"];
export default {name:"metadinha",description:"Ideia de foto de casal pra perfil",commands:["metadinha","metade"],usage:`${PREFIX}metadinha`,
handle:async({sendReply})=>{await sendReply(`💑 *METADINHA DO CLUB*\n\n${ideias[Math.floor(Math.random()*ideias.length)]}\n\nTira a foto, cada um usa uma metade no perfil e marca o par no !perfil. 📸`);}};
