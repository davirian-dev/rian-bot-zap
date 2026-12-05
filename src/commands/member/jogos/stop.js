import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const LETRAS_STOP = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J",
  "L", "M", "N", "O", "P", "R", "S", "T", "U", "V"
];

const CATEGORIAS_CLASSICAS = [
  "Nome de Pessoa",
  "Cidade ou País",
  "Comida ou Bebida",
  "Animal",
  "Objeto",
  "Filme, Série ou Música",
  "Profissão",
  "Cor ou Marca",
  "Parte do Corpo",
  "Verbo (Ação)",
  "Fruta",
  "Esporte ou Time"
];

const CATEGORIAS_HOT = [
  "Parte do Corpo",
  "Lugar para Transar",
  "Fetiche ou Fantasia",
  "Drink ou Bebida",
  "Elogio Picante",
  "Objeto de Quarto / Sex Shop",
  "Música de Clima Quente",
  "Ação nas Preliminares",
  "Peça de Roupa / Lingerie",
  "Motivo pra Mandar 'Oi Sumido'",
  "Nome de Crush / Ex",
  "Palavra Proibida (+18)"
];

const rodadasStop = new Map();

function sortearCategorias(remoteJid, key, lista, qtd = 6) {
  const escolhidas = [];
  for (let i = 0; i < qtd; i++) {
    escolhidas.push(drawFromDeck(remoteJid, key, lista));
  }
  return escolhidas;
}

export default {
  name: "stop",
  description: "Stop / Adedonha nativo no WhatsApp (modo clássico ou +18) com letra e 6 categorias",
  commands: ["stop", "stophot", "adedonha", "stopotschat"],
  usage: `${PREFIX}stop [hot | parar]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, commandName, remoteJid, pushName, sendReply, sendReact }) => {
    const sub = (args[0] || "").toLowerCase().trim();
    const cmdHot = (commandName || "").toLowerCase() === "stophot";

    if (sub === "parar" || sub === "encerrar" || sub === "fim") {
      const rodada = rodadasStop.get(remoteJid);
      if (!rodada) {
        return sendReply(`⚠️ Não há nenhuma rodada de Stop ativa. Inicie com *${PREFIX}stop* ou *${PREFIX}stop hot*!`);
      }
      rodadasStop.delete(remoteJid);
      await sendReact("🛑");
      return sendReply(
        `🛑 *STOP!! RODADA ENCERRADA POR ${pushName || "MEMBRO"}!* ⏱️\n\n` +
        `🔤 Letra da rodada: *${rodada.letra}*\n` +
        `📋 Hora do grupo conferir as respostas e votar no vencedor! 🏆\n\n` +
        `👉 Nova rodada: *${PREFIX}stop* ou *${PREFIX}stop hot*`
      );
    }

    const isHot = cmdHot || sub === "hot" || sub === "liberal" || sub === "+18";
    const letra = drawFromDeck(remoteJid, "stop-letra", LETRAS_STOP);
    const categorias = sortearCategorias(
      remoteJid,
      isHot ? "stop-cat-hot" : "stop-cat-classico",
      isHot ? CATEGORIAS_HOT : CATEGORIAS_CLASSICAS,
      6
    );

    rodadasStop.set(remoteJid, {
      letra,
      categorias,
      modo: isHot ? "🔥 HOT (+18)" : "⏱️ CLÁSSICO",
      iniciadoEm: Date.now()
    });

    await sendReact("⏱️");

    const listaFormatada = categorias.map((c, i) => `${i + 1}. *${c}:*`).join("\n");

    return sendReply(
      `⏱️ *STOP / ADEDONHA — ${isHot ? "MODO HOT 🔥" : "MODO CLÁSSICO"}*\n\n` +
      `🔤 *LETRA SORTEADA:* 【 *${letra}* 】\n\n` +
      `📋 *Preencha rápido com a letra ${letra}:*\n` +
      `${listaFormatada}\n\n` +
      `⚡ *Quem mandar todas as 6 respostas válidas primeiro grita STOP!* \n` +
      `🛑 Para encerrar a rodada: *${PREFIX}stop parar*\n` +
      `🌐 _Quer jogar a versão online cronometrada? Use *${PREFIX}salas stopots*_`
    );
  }
};
