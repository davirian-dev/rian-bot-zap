import { PREFIX } from "../../../config.js";
import { ACTIVE_PROFILE } from "../../../config/profile.js";
import {
  buscarJogadorFutGamerPorNick,
  ehGrupoFutGamer,
  formatarPerfilJogadorFutGamer,
  iniciarCadastroJogador,
  parseCadastroJogadorLinha,
  salvarJogadorFutGamer,
} from "../../../services/futgamer.js";

export default {
  name: "jogador",
  modules: ["gamer", "futebol"],
  description: "Perfil do jogador FutGamer: cadastro guiado e ficha gamer/fut",
  commands: ["jogador", "meujogador", "perfiljogador", "cadastrojogador"],
  usage: `${PREFIX}jogador (cadastro guiado) ou ${PREFIX}jogador Nick | jogo | plataforma | bairro | time | posição`,
  handle: async ({
    args,
    fullArgs,
    isReply,
    replyJid,
    remoteJid,
    userLid,
    mentions,
    sendReply,
    webMessage,
  }) => {
    const isGroup = remoteJid?.endsWith("@g.us");
    // Na instância Club (perfil tudo/club), cadastro só no PV ou em sala
    // FutGamer — não polui grupo do Club. Em instância gamer/futebol/
    // aluguel, o comando é da casa e roda em qualquer grupo.
    const instanciaClub = ["tudo", "club", "tudo-fallback-erro"].includes(ACTIVE_PROFILE.id);
    if (isGroup && instanciaClub && !ehGrupoFutGamer(remoteJid)) {
      await sendReply(
        "🎮 O perfil do jogador é da *FutGamer*! Manda *!jogador* no meu PV ou numa sala FutGamer pra criar o teu. ⚽",
      );
      return;
    }

    const texto = (fullArgs || args.join(" ")).trim();
    const sub = (args[0] || "").toLowerCase();

    if (sub === "ver" || sub === "perfil" || mentions?.[0] || (isReply && replyJid)) {
      const alvo = mentions?.[0] || (isReply ? replyJid : userLid);
      await sendReply(formatarPerfilJogadorFutGamer(alvo));
      return;
    }

    if (texto.includes("|")) {
      const dados = parseCadastroJogadorLinha(texto.replace(/^(editar|cadastro)\s+/i, ""));
      if (!dados?.nick) {
        await sendReply(
          `Formato: *${PREFIX}jogador Nick | jogo | plataforma | bairro | time | posição*\nEx.: ${PREFIX}jogador DaviFut | Free Fire | Mobile | Itapuã | Bahia | Freestyle`,
        );
        return;
      }
      salvarJogadorFutGamer(userLid, dados);
      await sendReply(`✅ *Cadastro FutGamer salvo!*\n\n${formatarPerfilJogadorFutGamer(userLid)}`);
      return;
    }

    if (texto && sub !== "editar" && sub !== "cadastro" && sub !== "novo") {
      const encontrado = buscarJogadorFutGamerPorNick(texto);
      if (encontrado) {
        await sendReply(formatarPerfilJogadorFutGamer(encontrado.hash));
        return;
      }
      await sendReply(
        `Não achei jogador com nick *"${texto}"*.\nManda *${PREFIX}jogador* pra criar o teu perfil ou *${PREFIX}meujogador* pra ver o teu.`,
      );
      return;
    }

    // Sem argumento: cadastro guiado passo a passo (PV ou sala FutGamer).
    // Se já tem cadastro e só chamou !meujogador, mostra a ficha.
    const comandoDigitado = String(webMessage?.message?.conversation || "")
      .trim()
      .toLowerCase();
    if (comandoDigitado.includes("meujogador") || comandoDigitado.includes("perfiljogador")) {
      await sendReply(formatarPerfilJogadorFutGamer(userLid));
      return;
    }
    const pergunta = iniciarCadastroJogador(userLid, remoteJid);
    await sendReply(pergunta || "Não consegui iniciar o cadastro agora. Tenta de novo já já. 🎮");
  },
};
