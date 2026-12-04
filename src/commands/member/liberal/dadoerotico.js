import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const DADOS_ACOES = [
  "Beijo suave e molhado",
  "Mordidinha de arrepiar",
  "Massagem com óleo quente",
  "Lamber com calma",
  "Tapa estalado",
  "Sussurrar com a respiração quente",
  "Beijo com pegada firme",
  "Chupão de leve",
  "Passar um cubo de gelo bem devagar",
  "Arranhar de leve com as unhas",
  "Beijar em câmera lenta por 30 segundos",
  "Fazer carinho com os olhos vendados",
  "Apertar com força e puxar pra perto",
  "Soprar devagar depois de molhar a pele",
  "Fazer trilha de beijos subindo devagar",
  "Provocar sem usar as mãos",
  "Beijar mordiscando e puxando de leve",
  "Massagear com pressão firme e ritmo lento"
];

const DADOS_LOCAIS = [
  "no pescoço",
  "na nuca",
  "na orelha",
  "na boca",
  "na virilha",
  "na coxa por dentro",
  "na bunda",
  "na barriga / abdômen",
  "nos seios / peitoral",
  "nos lábios inferiores",
  "na clavícula",
  "na lombar / base das costas",
  "no quadril",
  "nos ombros",
  "na lateral da cintura",
  "atrás do joelho",
  "no pulso e antebraço",
  "bem pertinho de onde mais arrepia"
];

export default {
  name: "dadoerotico",
  description: "Rola os 2 dados eróticos (+18) combinando uma ação sensual e uma parte do corpo",
  commands: ["dadoerotico", "dadohot", "dadosensual", "erotico"],
  usage: `${PREFIX}dadoerotico [@parceiro/alguém opcional]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, remoteJid, sendReply, sendReact, isReply, replyJid, mentions, pushName }) => {
    await sendReact("🎲");

    const acao = drawFromDeck(remoteJid, "dadoerotico-acao", DADOS_ACOES);
    const local = drawFromDeck(remoteJid, "dadoerotico-local", DADOS_LOCAIS);

    let mencoes = [];
    let textoAlvo = "";

    if (mentions && mentions.length > 0) {
      mencoes.push(mentions[0]);
      textoAlvo = ` com @${mentions[0].split("@")[0]}`;
    } else if (isReply && replyJid) {
      mencoes.push(replyJid);
      textoAlvo = ` com @${replyJid.split("@")[0]}`;
    }

    return sendReply(
      `🎲 *DADOS ERÓTICOS CASALZAUM* 🔞🔥\n\n` +
      `🎲 *Dado 1 (Ação):* ${acao}\n` +
      `🎯 *Dado 2 (Onde):* ${local}\n\n` +
      `Resultado combinado${textoAlvo}:\n` +
      `👉 *"${acao} ${local}"*! 😈🔥\n\n` +
      `_Quem aí topa pagar essa rodada?_ 🥂`,
      mencoes
    );
  }
};
