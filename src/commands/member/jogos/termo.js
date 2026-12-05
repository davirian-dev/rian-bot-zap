import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const PALAVRAS_GERAIS = [
  { palavra: "AMIGO", dica: "Quem está sempre do seu lado na resenha" },
  { palavra: "NOITE", dica: "Período em que o grupo mais esquenta" },
  { palavra: "FESTA", dica: "Evento com música, drinks e gente animada" },
  { palavra: "SONHO", dica: "Acontece enquanto você dorme (ou deseja muito)" },
  { palavra: "PRAIA", dica: "Areia, sol, mar e água de coco" },
  { palavra: "VINHO", dica: "Bebida clássica para um jantar romântico" },
  { palavra: "CLIMA", dica: "Quando a conversa fica quente, dizemos que rolou..." },
  { palavra: "SORTE", dica: "O que você precisa no cassino e na vida" },
  { palavra: "BRISA", dica: "Ventinho gostoso no fim da tarde" },
  { palavra: "CHAVE", dica: "Abre portas ou fecha o cadeado" },
  { palavra: "RITMO", dica: "Cadência da música ou da dança" },
  { palavra: "MAGIA", dica: "Sensação especial quando tudo se encaixa" },
  { palavra: "FUGIR", dica: "Escapar da rotina por um fim de semana" },
  { palavra: "OLHAR", dica: "Às vezes diz mais do que mil palavras" },
  { palavra: "MUNDO", dica: "Planeta inteiro onde vivemos" },
  { palavra: "PLANO", dica: "Estratégia para o fim de semana" },
  { palavra: "JOGAR", dica: "O que fazemos nos comandos de diversão" },
  { palavra: "TERMO", dica: "Nome famoso deste próprio jogo de 5 letras" },
  { palavra: "POEMA", dica: "Texto em versos cheio de sentimento" },
  { palavra: "TARDE", dica: "Entre o almoço e o pôr do sol" },
  { palavra: "CHUVA", dica: "Cai do céu e combina com filme e cobertor" },
  { palavra: "LETRA", dica: "Cada caractere que forma uma palavra" },
  { palavra: "FORCA", dica: "Outro jogo clássico de adivinhar palavras" },
  { palavra: "CALOR", dica: "Temperatura alta no verão ou no quarto" },
  { palavra: "SABOR", dica: "O que você sente ao provar um bom drink" },
  { palavra: "PODER", dica: "Força ou controle sobre uma situação" },
  { palavra: "DANCA", dica: "Movimento do corpo seguindo a música" },
  { palavra: "CARTA", dica: "Usada no baralho ou enviada como recado" },
  { palavra: "LIVRO", dica: "Cheio de páginas e histórias" },
  { palavra: "GRUPO", dica: "Onde toda essa galera conversa no WhatsApp" },
  { palavra: "AUDIO", dica: "Mensagem de voz no WhatsApp" },
  { palavra: "VIDEO", dica: "Gravação em movimento com som" },
  { palavra: "PRETO", dica: "Cor clássica que combina com tudo" },
  { palavra: "VERDE", dica: "Cor do quadradinho quando você acerta a posição" },
  { palavra: "CORES", dica: "Verde, amarelo, vermelho, azul..." },
  { palavra: "MENTE", dica: "Onde nascem as ideias e fantasias" },
  { palavra: "CORPO", dica: "Templo físico cheio de sentidos" },
  { palavra: "TOQUE", dica: "Contato físico suave ou intenso" },
  { palavra: "RISOS", dica: "O que acontece depois de uma boa piada" },
  { palavra: "BANDA", dica: "Grupo musical que toca ao vivo" },
  { palavra: "PALCO", dica: "Onde o artista faz o show" },
  { palavra: "HOTEL", dica: "Lugar para se hospedar em viagens" },
  { palavra: "DRINK", dica: "Coquetel gelado preparado na hora" },
  { palavra: "PRATA", dica: "Metal precioso abaixo do ouro" },
  { palavra: "ASTRO", dica: "Estrela ou corpo celeste do horóscopo" },
  { palavra: "SIGNO", dica: "Áries, Leão, Escorpião, Peixes..." },
  { palavra: "FELIZ", dica: "Sentimento de alegria plena" },
  { palavra: "SOLAR", dica: "Relacionado ao sol e boa energia" },
  { palavra: "FUGAZ", dica: "Algo rápido que passa num instante" }
].filter((item) => item.palavra.length === 5);

const PALAVRAS_HOT = [
  { palavra: "BEIJO", dica: "Encontro de lábios que pode começar tudo" },
  { palavra: "SWING", dica: "Troca consensual entre casais no meio liberal" },
  { palavra: "MOTEL", dica: "Refúgio clássico com suíte, espelho e hidro" },
  { palavra: "TESAO", dica: "Desejo intenso quando o clima esquenta" },
  { palavra: "CASAL", dica: "Dupla que forma a base do Club Casalzaum" },
  { palavra: "BUNDA", dica: "Parte do corpo que adora um tapa consensual" },
  { palavra: "PEITO", dica: "Região sensível do tronco" },
  { palavra: "GEMER", dica: "Som involuntário no ápice do prazer" },
  { palavra: "VENDA", dica: "Acessório nos olhos para aguçar o tato" },
  { palavra: "CORDA", dica: "Usada nas amarrações de Shibari" },
  { palavra: "CHUPA", dica: "Ação bem popular nas preliminares" },
  { palavra: "TARDE", dica: "Horário perfeito para um motel fora de pico" },
  { palavra: "CLUBE", dica: "Casa liberal ou comunidade exclusiva" },
  { palavra: "GOZAR", dica: "Chegar ao clímax máximo do prazer" },
  { palavra: "SUITE", dica: "Quarto caprichado para uma noite especial" },
  { palavra: "TOCAR", dica: "Explorar o corpo do parceiro com as mãos" },
  { palavra: "LAMBE", dica: "Passar a língua devagar onde arrepia" },
  { palavra: "MORDE", dica: "Dar aquela mordidinha no pescoço ou lábio" },
  { palavra: "SOLTO", dica: "Sem amarras, livre no meio liberal" },
  { palavra: "NOIVA", dica: "Fantasia clássica ou esposa em clima de lua de mel" },
  { palavra: "ROUPA", dica: "O que costuma ir parar no chão bem rápido" },
  { palavra: "BANHO", dica: "A dois no chuveiro com vidro embaçado" },
  { palavra: "VELAS", dica: "Iluminação baixa para clima romântico e sensual" },
  { palavra: "AROMA", dica: "Perfume que fica no lençol depois do encontro" },
  { palavra: "AMADA", dica: "Forma carinhosa de chamar quem você deseja" }
].filter((item) => item.palavra.length === 5);

const MAX_TENTATIVAS = 6;
const partidasTermo = new Map();

function normalizar(texto) {
  return (texto || "")
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z]/g, "");
}

function avaliarPalpite(palpite, segredo) {
  const resultado = Array(5).fill("⬛");
  const contagem = {};

  for (let i = 0; i < 5; i++) {
    const ch = segredo[i];
    contagem[ch] = (contagem[ch] || 0) + 1;
  }

  // 1ª passagem: letras corretas na posição exata
  for (let i = 0; i < 5; i++) {
    if (palpite[i] === segredo[i]) {
      resultado[i] = "🟩";
      contagem[palpite[i]] -= 1;
    }
  }

  // 2ª passagem: letras existentes em outra posição
  for (let i = 0; i < 5; i++) {
    if (resultado[i] === "🟩") continue;
    const ch = palpite[i];
    if (contagem[ch] > 0) {
      resultado[i] = "🟨";
      contagem[ch] -= 1;
    }
  }

  return resultado.join("");
}

function montarGrade(historico) {
  return historico
    .map((h, idx) => `${idx + 1}. ${h.quadrados}  *${h.palpite}*`)
    .join("\n");
}

export default {
  name: "termo",
  description: "Jogo Termo (palavra de 5 letras com quadradinhos 🟩🟨⬛) direto no WhatsApp",
  commands: ["termo", "termohot", "termop", "wordle"],
  usage: `${PREFIX}termo [palavra de 5 letras | hot | dica | parar]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, commandName, remoteJid, pushName, sendReply, sendReact }) => {
    const raw = (args[0] || "").trim();
    const sub = raw.toLowerCase();
    const cmdHot = (commandName || "").toLowerCase() === "termohot";

    // Iniciar nova partida (normal ou hot)
    if (!raw || sub === "novo" || sub === "hot" || sub === "liberal") {
      const isHot = cmdHot || sub === "hot" || sub === "liberal";
      const banco = isHot ? PALAVRAS_HOT : PALAVRAS_GERAIS;
      const item = drawFromDeck(remoteJid, isHot ? "termo-hot" : "termo-geral", banco);

      partidasTermo.set(remoteJid, {
        palavra: item.palavra,
        dica: item.dica,
        modo: isHot ? "🔥 HOT (+18)" : "🟩 CLÁSSICO",
        historico: []
      });

      await sendReact("🟩");
      return sendReply(
        `🟩 *TERMO DO GRUPO — ${isHot ? "MODO HOT 🔥" : "MODO CLÁSSICO"}*\n\n` +
        `Descubra a palavra secreta de *5 letras* em até *${MAX_TENTATIVAS} tentativas*!\n\n` +
        `🟩 Letra certa no lugar certo\n` +
        `🟨 Existe na palavra, mas em outro lugar\n` +
        `⬛ Não existe na palavra\n\n` +
        `👉 Chute usando: *${PREFIX}termo <palavra>*\n` +
        `💡 Dica: *${PREFIX}termo dica* | 🏳️ Encerrar: *${PREFIX}termo parar*\n` +
        `🌐 _Quer jogar o diário oficial? Use *${PREFIX}salas termo*_`
      );
    }

    if (sub === "parar" || sub === "desistir" || sub === "cancelar") {
      const jogo = partidasTermo.get(remoteJid);
      if (!jogo) {
        return sendReply(`⚠️ Nenhuma partida de Termo ativa. Comece com *${PREFIX}termo* ou *${PREFIX}termo hot*!`);
      }
      partidasTermo.delete(remoteJid);
      await sendReact("🏳️");
      return sendReply(
        `🏳️ *Termo encerrado!*\n` +
        `🔑 A palavra secreta era: *${jogo.palavra}*\n` +
        `💡 Dica: _${jogo.dica}_`
      );
    }

    if (sub === "dica") {
      const jogo = partidasTermo.get(remoteJid);
      if (!jogo) {
        return sendReply(`⚠️ Nenhuma partida ativa. Digite *${PREFIX}termo* para começar!`);
      }
      await sendReact("💡");
      return sendReply(
        `💡 *DICA DO TERMO (${jogo.modo}):*\n` +
        `• Pista: _${jogo.dica}_\n` +
        `• Começa com: *${jogo.palavra[0]}*`
      );
    }

    const jogo = partidasTermo.get(remoteJid);
    if (!jogo) {
      return sendReply(
        `⚠️ Nenhuma partida de Termo rolando agora!\n` +
        `👉 Inicie com *${PREFIX}termo* (clássico) ou *${PREFIX}termo hot* (+18).`
      );
    }

    const palpite = normalizar(raw);
    if (palpite.length !== 5) {
      return sendReply(`⚠️ Seu palpite precisa ter exatamente *5 letras* (sem espaços). Ex: *${PREFIX}termo noite*`);
    }

    const quadrados = avaliarPalpite(palpite, jogo.palavra);
    jogo.historico.push({ palpite, quadrados });

    const venceu = palpite === jogo.palavra;
    const acabou = venceu || jogo.historico.length >= MAX_TENTATIVAS;

    if (venceu) {
      partidasTermo.delete(remoteJid);
      await sendReact("🏆");
      const placar = jogo.historico.map((h) => h.quadrados).join("\n");
      return sendReply(
        `🏆 *ACERTOU O TERMO, ${pushName || "Membro"}!* 🎉\n\n` +
        `🔑 Palavra: *${jogo.palavra}* (${jogo.historico.length}/${MAX_TENTATIVAS})\n\n` +
        `${montarGrade(jogo.historico)}\n\n` +
        `📋 *Placar pra compartilhar:*\n` +
        `Termo ${jogo.modo} ${jogo.historico.length}/${MAX_TENTATIVAS}\n${placar}\n\n` +
        `👉 Jogar outro: *${PREFIX}termo* ou *${PREFIX}termo hot*`
      );
    }

    if (acabou) {
      partidasTermo.delete(remoteJid);
      await sendReact("💀");
      return sendReply(
        `💀 *FIM DE JOGO! Acabaram as ${MAX_TENTATIVAS} tentativas.*\n\n` +
        `${montarGrade(jogo.historico)}\n\n` +
        `🔑 A palavra era: *${jogo.palavra}*\n` +
        `💡 _${jogo.dica}_\n\n` +
        `👉 Tentar outra: *${PREFIX}termo* ou *${PREFIX}termo hot*`
      );
    }

    await sendReact("🎯");
    const restantes = MAX_TENTATIVAS - jogo.historico.length;
    return sendReply(
      `🟩 *TERMO (${jogo.modo}) — Tentativa ${jogo.historico.length}/${MAX_TENTATIVAS}*\n\n` +
      `${montarGrade(jogo.historico)}\n\n` +
      `⏳ Restam *${restantes}* tentativa(s). Chute: *${PREFIX}termo <5 letras>*`
    );
  }
};
