import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const ABERTURAS_GERAIS = [
  "Tudo começou numa sexta-feira chuvosa quando o celular apitou com uma mensagem anônima...",
  "Ninguém esperava que aquela viagem de fim de semana fosse virar a maior história do grupo...",
  "Eram exatamente 2h da manhã quando a porta do elevador travou entre o 8º e o 9º andar...",
  "O combinado era só tomar um drink rápido depois do trabalho, mas de repente...",
  "Assim que chegamos na festa secreta, o anfitrião entregou um envelope lacrado dizendo...",
  "A luz acabou na casa inteira bem na hora em que o segredo mais bem guardado ia ser revelado...",
  "Ele(a) olhou pro relógio, sorriu de canto e falou: 'Você confia em mim pra uma loucura agora?'...",
  "No meio do jantar de negócios, uma mensagem chegou por baixo da mesa mudando todo o plano...",
  "Quando o carro parou no mirante vazio, a playlist começou a tocar e o clima mudou na hora...",
  "A aposta parecia inocente no começo, até que a primeira carta virou na mesa..."
];

const ABERTURAS_HOT = [
  "A luz vermelha do quarto refletia no espelho enquanto o primeiro drink descia devagar...",
  "Chegamos no Club Casalzaum jurando que íamos só observar, mas bastou o primeiro olhar na pista...",
  "A chuva prendeu os dois na suíte com hidro bem na hora do check-out, então decidimos estender a noite...",
  "O áudio de 10 segundos chegou na madrugada dizendo exatamente onde nos encontrar sem falar com ninguém...",
  "Com a venda nos olhos e o gelo deslizando pelo pescoço, o jogo de provocações tinha acabado de começar...",
  "A festa privê já estava no auge quando outro casal puxou conversa no bar com uma proposta direta...",
  "Era pra ser só uma massagem relaxante com óleo quente depois de um dia cansativo, até que...",
  "A porta do elevador do hotel fechou e ninguém conseguiu esperar chegar até o quarto...",
  "Na roda de Verdade ou Desafio, a garrafa apontou exatamente para quem estava trocando olhares a noite toda...",
  "Os celulares ficaram no modo avião até amanhecer — só vinho, música baixa e zero limites..."
];

const MAX_FRASES = 30;
const historiasAtivas = new Map();

export default {
  name: "historia",
  description: "História coletiva no grupo: cada membro envia uma frase para continuar o conto",
  commands: ["historia", "contohot", "historiacoletiva", "contocoletivo"],
  usage: `${PREFIX}historia [nova | hot | <sua frase> | ler | fim]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, commandName, remoteJid, pushName, sendReply, sendReact }) => {
    const raw = (fullArgs || "").trim();
    const sub = raw.toLowerCase();
    const cmdHot = (commandName || "").toLowerCase() === "contohot";

    // Iniciar nova história (clássica ou hot)
    if (!raw || sub === "nova" || sub === "novo" || sub === "hot" || sub === "liberal") {
      const isHot = cmdHot || sub === "hot" || sub === "liberal";
      const abertura = drawFromDeck(
        remoteJid,
        isHot ? "historia-hot" : "historia-geral",
        isHot ? ABERTURAS_HOT : ABERTURAS_GERAIS
      );

      historiasAtivas.set(remoteJid, {
        modo: isHot ? "🔥 HOT (+18)" : "📖 CLÁSSICA",
        trechos: [{ autor: "Bot", texto: abertura }]
      });

      await sendReact("📖");
      return sendReply(
        `📖 *HISTÓRIA COLETIVA INICIADA — ${isHot ? "MODO HOT 🔥" : "MODO CLÁSSICO"}*\n\n` +
        `✍️ _"${abertura}"_\n\n` +
        `👉 Continue a história enviando:\n` +
        `*${PREFIX}historia <sua frase aqui>*\n\n` +
        `📚 Ver completa: *${PREFIX}historia ler* | 🏁 Finalizar: *${PREFIX}historia fim*`
      );
    }

    const historia = historiasAtivas.get(remoteJid);

    if (sub === "ler" || sub === "ver") {
      if (!historia) {
        return sendReply(`⚠️ Nenhuma história ativa no momento. Comece uma com *${PREFIX}historia* ou *${PREFIX}historia hot*!`);
      }
      await sendReact("📚");
      const textoCompleto = historia.trechos.map((t) => t.texto).join(" ");
      return sendReply(
        `📚 *HISTÓRIA ATÉ AGORA (${historia.modo})*\n` +
        `📝 _${historia.trechos.length}/${MAX_FRASES} trechos_\n\n` +
        `_${textoCompleto}_\n\n` +
        `👉 Continue com *${PREFIX}historia <sua frase>* ou encerre com *${PREFIX}historia fim*!`
      );
    }

    if (sub === "fim" || sub === "encerrar" || sub === "parar") {
      if (!historia) {
        return sendReply(`⚠️ Nenhuma história ativa para encerrar.`);
      }
      historiasAtivas.delete(remoteJid);
      await sendReact("🏁");
      const textoCompleto = historia.trechos.map((t) => t.texto).join(" ");
      const autores = [...new Set(historia.trechos.map((t) => t.autor).filter((a) => a !== "Bot"))];
      const creditos = autores.length ? autores.join(", ") : "Apenas o bot (ninguém continuou 😅)";

      return sendReply(
        `🏁 *CONTO COLETIVO FINALIZADO (${historia.modo})* 📖✨\n\n` +
        `_${textoCompleto}_\n\n` +
        `✍️ *Coautores:* ${creditos}\n\n` +
        `👉 Começar outra: *${PREFIX}historia* ou *${PREFIX}historia hot*`
      );
    }

    // Adicionar nova frase à história ativa
    if (!historia) {
      return sendReply(
        `⚠️ Nenhuma história ativa ainda!\n` +
        `👉 Inicie primeiro com *${PREFIX}historia* (clássica) ou *${PREFIX}historia hot* (+18).`
      );
    }

    const autor = pushName || "Membro";
    historia.trechos.push({ autor, texto: raw });

    if (historia.trechos.length >= MAX_FRASES) {
      historiasAtivas.delete(remoteJid);
      await sendReact("🏁");
      const textoCompleto = historia.trechos.map((t) => t.texto).join(" ");
      const autores = [...new Set(historia.trechos.map((t) => t.autor).filter((a) => a !== "Bot"))];
      return sendReply(
        `🏁 *HISTÓRIA COMPLETA (${MAX_FRASES} trechos atingidos!)* 📖🔥\n\n` +
        `_${textoCompleto}_\n\n` +
        `✍️ *Coautores:* ${autores.join(", ")}`
      );
    }

    await sendReact("✍️");
    const ultimos = historia.trechos.slice(-2).map((t) => t.texto).join(" ");
    return sendReply(
      `✍️ *${autor} continuou a história!* (${historia.trechos.length}/${MAX_FRASES})\n\n` +
      `... _${ultimos}_\n\n` +
      `👉 Próximo(a): *${PREFIX}historia <frase>* | 📚 *${PREFIX}historia ler* | 🏁 *${PREFIX}historia fim*`
    );
  }
};
