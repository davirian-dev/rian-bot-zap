import { PREFIX } from "../../../config.js";

const JOGOS_LINK = {
  gartic: {
    nome: "Gartic Phone",
    emoji: "🎨",
    url: "https://garticphone.com/pt",
    dominios: ["garticphone.com"],
    desc: "Telefone sem fio com desenhos — rende risada garantida no grupo!",
    comoCriar: "Abra o link, escolha o modo (ex: Normal ou Animação), clique em *Iniciar* e copie o link de convite."
  },
  stopots: {
    nome: "StopotS",
    emoji: "⏱️",
    url: "https://stopots.com",
    dominios: ["stopots.com"],
    desc: "Versão online e cronometrada do clássico Stop / Adedonha.",
    comoCriar: "Abra o link, clique em *Criar Sala*, escolha os temas (dá até pra criar temas +18!) e copie o link."
  },
  termo: {
    nome: "Termo",
    emoji: "🟩",
    url: "https://term.ooo",
    dominios: ["term.ooo"],
    desc: "Desafio diário de adivinhar uma palavra de 5 letras e mandar os quadradinhos no grupo.",
    comoCriar: "Abra o link, tente acertar a palavra do dia em até 6 tentativas e compartilhe o placar aqui!"
  }
};

function validarLinkOficial(rawUrl, dominiosPermitidos) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    return dominiosPermitidos.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export default {
  name: "salas",
  description: "Links oficiais e convites prontos para Gartic Phone, StopotS e Termo no navegador",
  commands: ["salas", "sala", "jogoslink", "gartic", "stopots"],
  usage: `${PREFIX}salas [gartic | stopots | termo] [link-da-sala]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, commandName, pushName, userLid, sendReply, sendReact }) => {
    await sendReact("🕹️");

    const cmd = (commandName || "").toLowerCase();
    let tipo = (args[0] || "").toLowerCase().trim();
    let link = (args[1] || "").trim();

    if (cmd === "gartic" || cmd === "stopots") {
      tipo = cmd;
      link = (args[0] || "").trim();
    }

    // Se pediu um jogo específico
    if (tipo && JOGOS_LINK[tipo]) {
      const jogo = JOGOS_LINK[tipo];

      // Se passou o link da sala criada, gera um card de convite pro grupo
      if (link) {
        if (!validarLinkOficial(link, jogo.dominios)) {
          return sendReply(
            `⚠️ Esse link não pertence ao domínio oficial do *${jogo.nome}* (${jogo.dominios.join(", ")}).\n\n` +
            `👉 Crie a sala em: ${jogo.url}\n` +
            `Depois mande: *${PREFIX}salas ${tipo} https://...*`
          );
        }

        const autor = userLid ? `@${userLid.split("@")[0]}` : pushName || "Um membro";
        return sendReply(
          `${jogo.emoji} *SALA ABERTA — ${jogo.nome.toUpperCase()}!* 🔥\n\n` +
          `👤 *Criada por:* ${autor}\n` +
          `🎮 *Jogo:* ${jogo.desc}\n\n` +
          `🔗 *Link pra entrar agora:*\n${link}\n\n` +
          `👇 _Bora entrar galera! Sem precisar baixar nada, roda direto no navegador!_ 🥂`,
          userLid ? [userLid] : []
        );
      }

      return sendReply(
        `${jogo.emoji} *${jogo.nome.toUpperCase()} — JOGO POR LINK* 🌐\n\n` +
        `📝 *Como funciona:* ${jogo.desc}\n` +
        `🛠️ *Como criar sala:* ${jogo.comoCriar}\n\n` +
        `🔗 *Link oficial:* ${jogo.url}\n\n` +
        `📢 *Já criou a sala?* Anuncie com destaque usando:\n` +
        `*${PREFIX}salas ${tipo} https://...*`
      );
    }

    return sendReply(
      `🕹️ *JOGOS POR LINK (DIRETO NO NAVEGADOR)* 🌐\n` +
      `_Sem baixar nada — basta criar a sala e chamar o grupo!_\n\n` +
      `🎨 *Gartic Phone* — Telefone sem fio com desenhos\n` +
      `👉 https://garticphone.com/pt\n\n` +
      `⏱️ *StopotS* — Stop online e cronometrado\n` +
      `👉 https://stopots.com\n\n` +
      `🟩 *Termo* — Palavra diária de 5 letras (compartilhe os quadradinhos!)\n` +
      `👉 https://term.ooo\n\n` +
      `📢 *Para anunciar sua sala no grupo com destaque:*\n` +
      `• *${PREFIX}salas gartic https://...*\n` +
      `• *${PREFIX}salas stopots https://...*\n\n` +
      `💡 *Prefere jogar direto aqui no WhatsApp?*\n` +
      `Use *${PREFIX}termo* (ou *${PREFIX}termo hot*) e *${PREFIX}stop* (ou *${PREFIX}stop hot*)! 🔥`
    );
  }
};
