import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const BANCO_FILMES_EMOJI = [
  { emojis: "🦁 👑 🌅 🐒", resposta: "O REI LEAO", tituloOriginal: "O Rei Leão", categoria: "Filme", dica: "Clássico da Disney na savana africana — Hakuna Matata!" },
  { emojis: "🚢 🧊 💔 🎻", resposta: "TITANIC", tituloOriginal: "Titanic", categoria: "Filme", dica: "Jack e Rose num navio que não podia afundar..." },
  { emojis: "🕶️ 💊 💻 🔫", resposta: "MATRIX", tituloOriginal: "Matrix", categoria: "Filme", dica: "Pílula azul ou pílula vermelha?" },
  { emojis: "🧙‍♂️ 💍 🌋 🧝", resposta: "O SENHOR DOS ANEIS", tituloOriginal: "O Senhor dos Anéis", categoria: "Filme", dica: "Um anel para a todos governar..." },
  { emojis: "⚡ 👓 🦉 🏰", resposta: "HARRY POTTER", tituloOriginal: "Harry Potter", categoria: "Filme", dica: "O menino bruxo que sobreviveu em Hogwarts!" },
  { emojis: "🦖 🌴 🚙 🧬", resposta: "JURASSIC PARK", tituloOriginal: "Jurassic Park", categoria: "Filme", dica: "Parque cheio de dinossauros clonados." },
  { emojis: "🕷️ 🕸️ 🏙️ 🦸‍♂️", resposta: "HOMEM ARANHA", tituloOriginal: "Homem-Aranha", categoria: "Filme", dica: "Com grandes poderes vêm grandes responsabilidades!" },
  { emojis: "🦇 🃏 🌃 🚗", resposta: "BATMAN", tituloOriginal: "Batman", categoria: "Filme", dica: "O Cavaleiro das Trevas de Gotham City." },
  { emojis: "🎈 🤡 🌧️ ⛵", resposta: "IT A COISA", tituloOriginal: "It: A Coisa", categoria: "Filme", dica: "Terror famoso com um palhaço sinistro no bueiro." },
  { emojis: "❄️ 👸 ⛄ 🎶", resposta: "FROZEN", tituloOriginal: "Frozen", categoria: "Filme", dica: "Livre estou, livre estou!" },
  { emojis: "🚗 💨 🔥 👨‍👩‍👧‍👦", resposta: "VELOZES E FURIOSOS", tituloOriginal: "Velozes e Furiosos", categoria: "Filme", dica: "Corridas de rua e o Toretto falando de família!" },
  { emojis: "👽 🚲 🌕 👉", resposta: "ET", tituloOriginal: "E.T. - O Extraterrestre", categoria: "Filme", dica: "E.T. telefone, minha casa..." },
  { emojis: "🦈 🏖️ 🚤 😱", resposta: "TUBARAO", tituloOriginal: "Tubarão", categoria: "Filme", dica: "Clássico do suspense no mar — tã-nã, tã-nã..." },
  { emojis: "🎭 💰 🏦 🇪🇸", resposta: "LA CASA DE PAPEL", tituloOriginal: "La Casa de Papel", categoria: "Série", dica: "Assalto à Casa da Moeda com macacão vermelho e Bella Ciao!" },
  { emojis: "🧪 💎 🚐 🤠", resposta: "BREAKING BAD", tituloOriginal: "Breaking Bad", categoria: "Série", dica: "Professor de química que vira Heisenberg." },
  { emojis: "🚲 💡 🧇 👾", resposta: "STRANGER THINGS", tituloOriginal: "Stranger Things", categoria: "Série", dica: "Mundo Invertido, Eleven e anos 80 na Netflix!" },
  { emojis: "🐉 ⚔️ 👑 ❄️", resposta: "GAME OF THRONES", tituloOriginal: "Game of Thrones", categoria: "Série", dica: "O inverno está chegando — disputa pelo Trono de Ferro." },
  { emojis: "🦑 🔴 🟢 💰", resposta: "ROUND 6", tituloOriginal: "Round 6", categoria: "Série", dica: "Batatinha frita 1, 2, 3 valendo bilhões!" },
  { emojis: "☕ 🛋️ 👫 🗽", resposta: "FRIENDS", tituloOriginal: "Friends", categoria: "Série", dica: "Seis amigos inseparáveis em Nova York." },
  { emojis: "🧟‍♂️ 🔫 🏥 🌲", resposta: "THE WALKING DEAD", tituloOriginal: "The Walking Dead", categoria: "Série", dica: "Sobrevivência num apocalipse zumbi." },
  { emojis: "🤵 🌹 💼 🔫", resposta: "O PODEROSO CHEFAO", tituloOriginal: "O Poderoso Chefão", categoria: "Filme", dica: "Vou fazer uma proposta que ele não poderá recusar." },
  { emojis: "🥊 🏃‍♂️ 🪜 🇺🇸", resposta: "ROCKY", tituloOriginal: "Rocky", categoria: "Filme", dica: "Boxeador subindo a escadaria famoso no cinema." },
  { emojis: "🍫 🏭 🎩 👦", resposta: "A FANTASTICA FABRICA DE CHOCOLATE", tituloOriginal: "A Fantástica Fábrica de Chocolate", categoria: "Filme", dica: "Willy Wonka e o bilhete dourado!" },
  { emojis: "👻 🚫 🔫 🚗", resposta: "OS CACA FANTASMAS", tituloOriginal: "Os Caça-Fantasmas", categoria: "Filme", dica: "Quem você vai chamar? Ghostbusters!" },
  { emojis: "🐼 🥋 🍜 🏔️", resposta: "KUNG FU PANDA", tituloOriginal: "Kung Fu Panda", categoria: "Filme", dica: "O Dragão Guerreiro mais comilão das animações." },
  { emojis: "🐠 🔍 🌊 🐢", resposta: "PROCURANDO NEMO", tituloOriginal: "Procurando Nemo", categoria: "Filme", dica: "Peixe-palhaço cruzando o oceano pra achar o filho." },
  { emojis: "🧠 😢 😊 😡", resposta: "DIVERTIDA MENTE", tituloOriginal: "Divertida Mente", categoria: "Filme", dica: "Alegria, Tristeza, Raiva, Medo e Nojinho!" },
  { emojis: "🔥 ⛓️ 😈 🏢", resposta: "CINQUENTA TONS DE CINZA", tituloOriginal: "Cinquenta Tons de Cinza", categoria: "Filme", dica: "Christian Grey e o quarto vermelho famoso no cinema +18!" },
  { emojis: "🦜 🏴‍☠️ 🧭 ⚓", resposta: "PIRATAS DO CARIBE", tituloOriginal: "Piratas do Caribe", categoria: "Filme", dica: "Capitão Jack Sparrow e o Pérola Negra." },
  { emojis: "🤖 🌱 🚀 🗑️", resposta: "WALLE", tituloOriginal: "WALL-E", categoria: "Filme", dica: "Robozinho solitário limpando a Terra e apaixonado pela EVA." },
  { emojis: "🔫 🕶️ 🇧🇷 💀", resposta: "TROPA DE ELITE", tituloOriginal: "Tropa de Elite", categoria: "Filme", dica: "Pede pra sair! Clássico brasileiro do Capitão Nascimento." },
  { emojis: "⚽ 🏘️ 📸 🇧🇷", resposta: "CIDADE DE DEUS", tituloOriginal: "Cidade de Deus", categoria: "Filme", dica: "Dadinho é o caralho, meu nome agora é Zé Pequeno!" }
];

const partidasFilme = new Map();

function normalizar(texto) {
  return (texto || "")
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]/g, "");
}

export default {
  name: "qualfilme",
  description: "Adivinhe o Filme ou Série pelos emojis com dicas e placar",
  commands: ["qualfilme", "qualserie", "filmeemoji", "emojifilme"],
  usage: `${PREFIX}qualfilme [palpite | novo | dica | parar]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, remoteJid, pushName, sendReply, sendReact }) => {
    const palpite = args.join(" ").trim();
    const sub = palpite.toLowerCase();

    if (!palpite || sub === "novo" || sub === "iniciar" || sub === "start") {
      const item = drawFromDeck(remoteJid, "qualfilme", BANCO_FILMES_EMOJI);

      partidasFilme.set(remoteJid, {
        ...item,
        tentativas: 0
      });

      await sendReact("🎬");
      return sendReply(
        `🎬 *ADIVINHE O ${item.categoria.toUpperCase()} PELOS EMOJIS!* 🍿\n\n` +
        `┌────────────────────────┐\n` +
        `   ${item.emojis}\n` +
        `└────────────────────────┘\n\n` +
        `🏷️ *Categoria:* ${item.categoria}\n` +
        `💡 *Dica:* ${item.dica}\n\n` +
        `👉 Chute: *${PREFIX}qualfilme titanic*\n` +
        `🔍 Pista extra: *${PREFIX}qualfilme dica* | 🏳️ Parar: *${PREFIX}qualfilme parar*`
      );
    }

    if (sub === "parar" || sub === "desistir" || sub === "cancelar") {
      const jogo = partidasFilme.get(remoteJid);
      if (!jogo) {
        return sendReply(`⚠️ Nenhum desafio de filme ativo. Comece com *${PREFIX}qualfilme*!`);
      }
      partidasFilme.delete(remoteJid);
      await sendReact("🏳️");
      return sendReply(
        `🏳️ *Desafio encerrado!*\n` +
        `🎬 A resposta era: *${jogo.tituloOriginal}* (${jogo.categoria})\n` +
        `Emojis: ${jogo.emojis}`
      );
    }

    if (sub === "dica") {
      const jogo = partidasFilme.get(remoteJid);
      if (!jogo) {
        return sendReply(`⚠️ Nenhuma partida ativa. Digite *${PREFIX}qualfilme* para começar!`);
      }
      await sendReact("💡");
      return sendReply(
        `💡 *PISTA EXTRA:*\n` +
        `• Categoria: *${jogo.categoria}*\n` +
        `• Começa com: *${jogo.tituloOriginal.charAt(0)}*\n` +
        `• Palavras: *${jogo.tituloOriginal.split(" ").length}*`
      );
    }

    const jogo = partidasFilme.get(remoteJid);
    if (!jogo) {
      return sendReply(
        `⚠️ Nenhum desafio de filme rolando agora!\n` +
        `👉 Digite *${PREFIX}qualfilme* para começar!`
      );
    }

    jogo.tentativas += 1;
    const palpiteNorm = normalizar(palpite);
    const respostaNorm = normalizar(jogo.resposta);

    if (
      palpiteNorm === respostaNorm ||
      palpiteNorm.includes(respostaNorm) ||
      (respostaNorm.includes(palpiteNorm) && palpiteNorm.length >= 4)
    ) {
      partidasFilme.delete(remoteJid);
      await sendReact("🏆");
      return sendReply(
        `🏆 *ACERTOU EM CHEIO, ${pushName || "Membro"}!* 🎬🍿\n\n` +
        `✨ *${jogo.categoria}:* *${jogo.tituloOriginal}*\n` +
        `🎭 *Emojis:* ${jogo.emojis}\n` +
        `🔢 *Chutes até acertar:* ${jogo.tentativas}\n\n` +
        `👉 Próximo desafio: *${PREFIX}qualfilme*`
      );
    }

    await sendReact("❌");
    return sendReply(
      `❌ *Errou!* "${palpite}" não é a resposta certa!\n\n` +
      `┌────────────────────────┐\n` +
      `   ${jogo.emojis}\n` +
      `└────────────────────────┘\n\n` +
      `💡 *Dica:* ${jogo.dica}\n` +
      `👉 Tente de novo: *${PREFIX}qualfilme titanic* ou *${PREFIX}qualfilme dica*`
    );
  }
};
