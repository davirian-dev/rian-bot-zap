import { PREFIX } from "../../../config.js";
import { getPrefix } from "../../../utils/database.js";

const QUESTIONS = [
  {
    q: "Qual empresa desenvolveu o jogo eFootball (antigo PES)?",
    options: ["EA Sports", "Konami", "Ubisoft", "Capcom"],
    answer: 1,
  },
  {
    q: "Em Counter-Strike, quantos jogadores formam cada time em uma partida competitiva padrão?",
    options: ["4", "5", "6", "7"],
    answer: 1,
  },
  {
    q: "Qual é o nome da cidade principal de GTA: San Andreas?",
    options: ["Vice City", "Liberty City", "Los Santos", "Night City"],
    answer: 2,
  },
  {
    q: "Qual jogo popularizou o modo Battle Royale com construção de estruturas?",
    options: ["PUBG", "Apex Legends", "Fortnite", "Warzone"],
    answer: 2,
  },
  {
    q: "Em League of Legends, qual é o nome do mapa principal 5v5?",
    options: ["Summoner's Rift", "Howling Abyss", "Twisted Treeline", "Ascent"],
    answer: 0,
  },
  {
    q: "Qual é o nome do protagonista de God of War?",
    options: ["Dante", "Kratos", "Geralt", "Arthur Morgan"],
    answer: 1,
  },
  {
    q: "Qual estúdio criou Elden Ring e Dark Souls?",
    options: ["FromSoftware", "Bethesda", "CD Projekt Red", "Square Enix"],
    answer: 0,
  },
  {
    q: "Em Valorant, qual função é focada em abrir espaço e buscar eliminações?",
    options: ["Controlador", "Sentinela", "Iniciador", "Duelista"],
    answer: 3,
  },
  {
    q: "Qual é o bloco mais resistente quebrável em sobrevivência no Minecraft (sem contar Bedrock)?",
    options: ["Pedregulho", "Obsidiana", "Ferro", "Netherrack"],
    answer: 1,
  },
  {
    q: "Qual console da Sony foi lançado em 2020?",
    options: ["PlayStation 3", "PlayStation 4", "PlayStation 5", "PS Vita"],
    answer: 2,
  },
];

const activeQuizzes = new Map();
const LETTERS = ["A", "B", "C", "D"];

export default {
  name: "quiz-gamer",
  module: "gamer",
  description: "Quiz gamer com perguntas e placar no grupo",
  commands: ["quizgamer", "triviagamer"],
  usage: `${PREFIX}quizgamer [A|B|C|D]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, remoteJid, userLid, pushName, sendReply, sendSuccessReply }) => {
    const p = getPrefix(remoteJid);
    const arg = String(args[0] || "").trim().toUpperCase();

    let state = activeQuizzes.get(remoteJid);
    if (!state) {
      state = { current: null, scores: {} };
      activeQuizzes.set(remoteJid, state);
    }

    if (["A", "B", "C", "D"].includes(arg)) {
      if (!state.current) {
        await sendReply(`❓ Nenhuma pergunta ativa. Comece uma com *${p}quizgamer*!`);
        return;
      }

      const chosenIdx = LETTERS.indexOf(arg);
      const correctIdx = state.current.answer;

      if (chosenIdx === correctIdx) {
        const name = pushName || userLid.split("@")[0];
        state.scores[userLid] = {
          name,
          pts: (state.scores[userLid]?.pts || 0) + 1,
        };
        const answered = state.current;
        state.current = null;
        await sendSuccessReply(
          `🎉 *${name}* acertou! Resposta: *${LETTERS[correctIdx]}) ${answered.options[correctIdx]}*\n` +
            `🏆 Pontuação de ${name}: *${state.scores[userLid].pts} pt(s)*`,
        );
        return;
      }

      await sendReply(`❌ *${pushName || "Jogador"}*, não é a letra *${arg}*! Tente outra.`);
      return;
    }

    const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
    state.current = q;

    const opts = q.options.map((o, i) => `${LETTERS[i]}) ${o}`).join("\n");
    await sendReply(
      `🎮 *QUIZ GAMER*\n\n${q.q}\n\n${opts}\n\nResponda com: *${p}quizgamer A* (ou B, C, D)`,
    );
  },
};
