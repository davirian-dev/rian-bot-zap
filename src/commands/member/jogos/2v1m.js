import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const IDEIAS_2V1M = [
  "Uma viagem louca, um segredo de trabalho e uma história de madrugada.",
  "Um fetiche que você já realizou, um lugar inusitado onde ficou e uma mentira bem convincente.",
  "Algo que você já fez num motel, uma mania estranha e um crush famoso.",
  "Um talento oculto, um mico em público e uma aventura em festa privê.",
  "Um drink que te derruba, uma cidade que você ama e uma loucura de amor.",
  "Uma regra que você nunca quebra, um desejo que ainda vai realizar e algo que ninguém do grupo imagina.",
  "Um encontro que deu muito certo, um que deu muito errado e uma história inventada.",
  "Algo sobre seu primeiro beijo, sua maior ousadia e seu maior medo."
];

function extrairTresFrases(texto) {
  const limpo = (texto || "").trim();
  if (!limpo) return [];

  if (limpo.includes("|")) {
    return limpo.split("|").map((s) => s.trim()).filter(Boolean);
  }
  if (limpo.includes("\n")) {
    return limpo.split("\n").map((s) => s.trim()).filter(Boolean);
  }
  return limpo.split(",").map((s) => s.trim()).filter(Boolean);
}

export default {
  name: "2v1m",
  description: "Cria enquete de 2 Verdades e 1 Mentira no grupo para a galera adivinhar",
  commands: ["2v1m", "mentira", "verdades"],
  usage: `${PREFIX}2v1m frase1, frase2, frase3`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, remoteJid, pushName, sendReply, sendPoll, sendReact }) => {
    const raw = (fullArgs || "").trim();

    if (!raw) {
      await sendReact("🕵️");
      const ideia = drawFromDeck(remoteJid, "2v1m-ideias", IDEIAS_2V1M);
      return sendReply(
        `🕵️ *2 VERDADES E 1 MENTIRA* 🎭\n\n` +
        `Mande 3 fatos sobre você separados por *vírgula* (2 verdadeiros e 1 inventado) que eu crio a *Enquete* na hora pro grupo votar!\n\n` +
        `📌 *Como usar:*\n` +
        `*${PREFIX}2v1m Já fui pra casa liberal, Tenho medo de avião, Nunca beijei alguém do mesmo sexo*\n\n` +
        `💡 *Sugestão de tema:* _${ideia}_`
      );
    }

    const frases = extrairTresFrases(raw);

    if (frases.length !== 3) {
      return sendReply(
        `⚠️ Envie exatamente *3 frases* separadas por *vírgula*!\n\n` +
        `Exemplo:\n*${PREFIX}2v1m Frase 1, Frase 2, Frase 3*`
      );
    }

    await sendReact("🎭");
    const autor = pushName || "Membro";

    if (typeof sendPoll === "function") {
      const opcoes = frases.map((f, idx) => ({
        optionName: `${idx + 1}️⃣ ${f}`.slice(0, 95)
      }));

      await sendPoll(
        `🕵️ 2 Verdades e 1 Mentira de ${autor} — Qual é a MENTIRA?`,
        opcoes,
        true
      );
      return;
    }

    return sendReply(
      `🕵️ *2 VERDADES E 1 MENTIRA — ${autor}* 🎭\n\n` +
      `1️⃣ ${frases[0]}\n` +
      `2️⃣ ${frases[1]}\n` +
      `3️⃣ ${frases[2]}\n\n` +
      `👇 _Qual dessas 3 é a MENTIRA? Chutem aí!_`
    );
  }
};
