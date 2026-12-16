/**
 * Menu principal (Hub enxuto + Abas temáticas)
 *
 * @author Davi Rian & Dev Gui
 */
import pkg from "../package.json" with { type: "json" };
import { BOT_NAME } from "./config.js";
import { getPrefix } from "./utils/database.js";
import { readMore } from "./utils/index.js";
import { ACTIVE_PROFILE, isModuleEnabled } from "./config/profile.js";
import { ehGrupoFutGamer } from "./services/futgamer.js";
import {
  PLANOS_CLIENTE,
  configClienteGrupo,
  ehPerfilCliente,
  planoCobre,
} from "./services/clientePlano.js";

/**
 * Vitrine do cliente de aluguel: curta, por dor → comando, só o que o
 * plano do grupo + módulos do perfil cobrem. Nada de Club/+18/dono.
 * Exportada pra teste de plano sem precisar subir a instância.
 */
export function menuClienteMessage(groupJid, { profile = ACTIVE_PROFILE, config } = {}) {
  const prefix = getPrefix(groupJid);
  const cfg = config || configClienteGrupo(groupJid);
  const plano = cfg.plano || "basico";
  const info = PLANOS_CLIENTE[plano];
  const titulo = (cfg.negocio || profile.botName || "Rian Bot").toUpperCase();
  const temModulo = (mod) => profile.modulesSet.has(mod);

  const secoes = [];
  secoes.push(
    `🛡️ *Organizar o grupo*\n` +
      `• *${prefix}menuadmin* ➔ Moderação e segurança (admins)\n` +
      `• *${prefix}nota* ➔ Regras e avisos fixos do grupo\n` +
      `• *${prefix}sticker* ➔ Figurinha de foto/vídeo (manda a mídia com o comando)`,
  );
  if (planoCobre(plano, "medio") && (temModulo("jogos") || temModulo("futebol") || temModulo("gamer"))) {
    secoes.push(
      `🎮 *Engajar a galera*\n` +
        (temModulo("jogos") ? `• *${prefix}jogos* ➔ Jogos em grupo\n` : "") +
        (temModulo("futebol") ? `• *${prefix}menufutebol* ➔ Futebol ao vivo, tabela e bolão\n` : "") +
        (temModulo("gamer") ? `• *${prefix}menugamer* ➔ Games, promoções e torneio\n` : "") +
        `• *${prefix}relatorio* ➔ Uso da semana (admin)`,
    );
  }
  if (planoCobre(plano, "completo") && temModulo("dinheiro")) {
    secoes.push(
      `🏪 *Atender e vender*\n` +
        `• *${prefix}catalogo* ➔ Produtos/serviços e preços\n` +
        `• *${prefix}agendar* ➔ Horários e pedidos de agendamento\n` +
        `• *${prefix}cobrar* ➔ Cobrança Pix copia-e-cola\n` +
        `• *${prefix}faq* ➔ Perguntas frequentes do negócio`,
    );
  }
  if (planoCobre(plano, "completo") && temModulo("ia")) {
    secoes.push(
      `🤖 *Inteligência Artificial*\n` +
        `• *${prefix}menuia* ➔ IA, resumo e transcrição de áudio`,
    );
  }
  if (temModulo("midia")) {
    secoes.push(`📥 *Mídias e ferramentas*\n• *${prefix}menumidias* ➔ Downloads, áudio e utilitários`);
  }

  return (
    `⚡ *${titulo}*\n` +
    `Plano *${info.nome}* (${info.preco}) • Prefixo: *${prefix}*\n\n` +
    secoes.join("\n\n") +
    `\n\n💡 *Dica:* ${prefix}info [comando] mostra como usar qualquer comando.` +
    (plano !== "completo"
      ? `\n📦 Quer IA, catálogo, Pix e agendamento? O plano *Completo* libera — fala com o dono do bot.`
      : "")
  );
}

export function menuClienteListPayload(groupJid, { profile = ACTIVE_PROFILE, config } = {}) {
  const p = getPrefix(groupJid);
  const cfg = config || configClienteGrupo(groupJid);
  const plano = cfg.plano || "basico";
  const row = (command, title, description) => ({ title, description, rowId: `${p}${command}` });
  const rows = [
    row("menuadmin", "🛡️ Moderação & Segurança", "Painel de moderação (admins)"),
    row("menumidias", "📥 Mídias & Ferramentas", "Downloads, figurinhas, áudio & utilitários"),
  ];
  if (planoCobre(plano, "medio")) {
    rows.push(row("jogos", "🎮 Jogos & Diversão", "Jogos em grupo e dinâmicas"));
    if (profile.modulesSet.has("gamer")) rows.push(row("menugamer", "🎮 Menu Gamer", "Promoções, squad, torneio & mangá"));
    if (profile.modulesSet.has("futebol")) rows.push(row("menufutebol", "⚽ Menu Futebol", "Ao vivo, tabela, artilharia & bolão"));
    rows.push(row("relatorio", "📊 Relatório da semana", "Comandos mais usados (admin)"));
  }
  if (planoCobre(plano, "completo") && profile.modulesSet.has("dinheiro")) {
    rows.push(
      row("catalogo", "🛍️ Catálogo", "Produtos/serviços e preços"),
      row("agendar", "🗓️ Agendar", "Horários disponíveis"),
      row("faq", "❓ Perguntas frequentes", "Dúvidas do negócio"),
      row("loja", "🛒 Loja", "Produtos e checkout Pix"),
    );
  }
  if (planoCobre(plano, "completo") && profile.modulesSet.has("ia")) {
    rows.push(row("menuia", "🤖 Inteligência Artificial", "IA, resumo e transcrição"));
  }
  return {
    title: `⚡ ${(cfg.negocio || profile.botName || "Rian Bot").toUpperCase()}`,
    text: `Escolhe uma opção tocando no botão abaixo.\n\nMenu em texto puro: *${p}menu texto*`,
    footer: `Plano ${PLANOS_CLIENTE[plano].nome} • Prefixo: ${p}`,
    buttonText: "🧭 Abrir menu",
    sections: [{ title: "🧭 Menu do cliente", rows }],
  };
}

export function menuMessage(groupJid) {
  const date = new Date();
  const prefix = getPrefix(groupJid);

  if (ehPerfilCliente()) {
    return menuClienteMessage(groupJid);
  }

  if (ehGrupoFutGamer(groupJid)) {
    return `🎮⚽ *FUTGAMER*\n\n` +
      `• *${prefix}jogador* ➔ Criar/editar teu perfil do jogador\n` +
      `• *${prefix}meujogador* / *${prefix}perfil* ➔ Tua ficha, patente e XP\n` +
      `• *${prefix}rank* ➔ Ranking hoje/semana/geral\n` +
      `• *${prefix}daily* ➔ Moedas diárias FutGamer\n` +
      `• *${prefix}jornalfutgamer* ➔ Jornal FutGamer\n` +
      `• *${prefix}menugamer* ➔ Promoções, squad, torneio & mangá\n` +
      `• *${prefix}menufutebol* ➔ Ao vivo, tabela, artilharia & bolão\n` +
      `• *${prefix}jogos* ➔ Jogos em grupo\n` +
      `• *${prefix}menumidias* ➔ Figurinhas, downloads & ferramentas\n\n` +
      `💡 *Dica:* ${prefix}info [comando] mostra como usar qualquer comando.`;
  }

  return `╭━━⪩ 👑 ${BOT_NAME.toUpperCase()} ⪨━━${readMore()}
▢
▢ • Data: ${date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} | Hora: ${date.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" })}
▢ • Prefixo: *${prefix}* | Versão: ${pkg.version}
▢
╰━━─「🪐」─━━

╭━━⪩ 🧭 ABAS DO MENU (ESCOLHA UM TEMA) ⪨━━
▢
▢ • *${prefix}menuclube* ➔ Club Casalzaum, Guias, Criadores & VIP
▢ • *${prefix}jogos* ➔ Jogos +18, Em Grupo, Cassino & Dinâmicas
▢ • *${prefix}menuia* ➔ Inteligência Artificial, Imagens & Vozes
▢ • *${prefix}menumidias* ➔ Downloads, Figurinhas, Áudio & Ferramentas
▢ • *${prefix}menuadmin* ➔ Painel de Moderação & Segurança
▢ • *${prefix}menuloja* ➔ Loja Pix, Achadinhos & Renovação
▢ • *${prefix}comousar* ➔ Guia passo a passo de como usar o bot
▢
╰━━─「🧭」─━━

╭━━⪩ ⭐ MAIS USADOS NO GRUPO ⪨━━
▢
▢ • ${prefix}casalzaum ➔ Apresentação oficial dos ADMs Davi & Mari
▢ • ${prefix}regras ➔ Regulamento oficial e convivência
▢ • ${prefix}pv ➔ O que fazer se alguém invadir seu privado
▢ • ${prefix}meioliberal ➔ Intuito do grupo, dicas e glossário
▢ • ${prefix}comofunciona ➔ Como funciona a Portaria e o Grupo Principal
▢ • ${prefix}saude / ${prefix}privacidade ➔ Guias de cuidado e proteção
▢ • ${prefix}grupos ➔ Lista dos 12 subgrupos temáticos
▢ • ${prefix}vip ➔ Conteúdos exclusivos & Casalzaum VIP
▢ • ${prefix}sticker / ${prefix}stickeraudio ➔ Criar figurinha (foto, vídeo ou com som)
▢ • ${prefix}play / ${prefix}playvideo ➔ Baixar música ou vídeo do YouTube
▢
╰━━─「⭐」─━━

💡 *Dica:* Todos os comandos estão nas abas temáticas acima. Digite *${prefix}info [comando]* para ver como usar qualquer comando específico.`;
}

/**
 * Payload da lista interativa do !menu (single_select nativo, com nó <biz>
 * aplicado na camada de envio). Cada linha tem id "<prefixo><comando>" e a
 * seleção volta como se o membro tivesse digitado o comando — validada
 * contra MENU_SELECTABLE_COMMANDS na extração da mensagem.
 */
export function menuListPayload(groupJid) {
  if (ehPerfilCliente()) {
    return menuClienteListPayload(groupJid);
  }
  const p = getPrefix(groupJid);
  const row = (command, title, description) => ({
    title,
    description,
    rowId: `${p}${command}`,
  });

  if (ehGrupoFutGamer(groupJid)) {
    return {
      title: "🎮⚽ FUTGAMER",
      text: `Escolhe uma aba tocando no botão abaixo.\n\nMenu em texto puro: *${p}menu texto*`,
      footer: `Prefixo: ${p} • Versão: ${pkg.version}`,
      buttonText: "🧭 Abrir menu",
      sections: [
        {
          title: "🎮 FutGamer",
          rows: [
            row("jogador", "🎮 Meu perfil de jogador", "Cadastro guiado: nick, jogo, bairro, time"),
            row("rank", "🏆 Ranking FutGamer", "Hoje, semana e geral"),
            row("jornalfutgamer", "🗞️ Jornal FutGamer", "Top da semana e aniversariantes"),
            row("menugamer", "🎮 Menu Gamer", "Promoções, squad, torneio & mangá"),
            row("menufutebol", "⚽ Menu Futebol", "Ao vivo, tabela, artilharia & bolão"),
            row("jogos", "🕹️ Jogos em grupo", "Quiz, forca, termo e mais"),
            row("menumidias", "📥 Mídias & Ferramentas", "Downloads, figurinhas, áudio & utilitários"),
          ],
        },
      ],
    };
  }

  const payload = {
    title: `👑 ${BOT_NAME.toUpperCase()}`,
    text:
      `Escolhe uma aba tocando no botão abaixo.\n\n` +
      `Figurinha: manda a foto com *${p}sticker* • Música: *${p}play [nome]*\n` +
      `Menu em texto puro: *${p}menu texto*`,
    footer: `Prefixo: ${p} • Versão: ${pkg.version}`,
    buttonText: "🧭 Abrir menu",
    sections: [
      {
        title: "🧭 Abas do menu",
        rows: [
          row("menuclube", "🥂 Club Casalzaum", "Guias, criadores & VIP"),
          row("jogos", "🎮 Jogos & Diversão", "Jogos +18, em grupo, cassino & dinâmicas"),
          row("menuia", "🤖 Inteligência Artificial", "IA, imagens & vozes"),
          row("menumidias", "📥 Mídias & Ferramentas", "Downloads, figurinhas, áudio & utilitários"),
          row("menuadmin", "🛡️ Moderação & Segurança", "Painel de moderação (admins)"),
          row("comousar", "📖 Como usar", "Guia passo a passo do bot"),
        ],
      },
      {
        title: "⭐ Atalhos mais usados",
        rows: [
          row("regras", "📜 Regras", "Regulamento oficial e convivência"),
          row("vip", "💎 VIP", "Conteúdos exclusivos & Casalzaum VIP"),
          row("casalzaum", "👑 Davi & Mari", "Apresentação oficial dos ADMs"),
          row("grupos", "👥 Grupos", "Lista dos subgrupos temáticos"),
          row("epicgratis", "🎁 Jogo grátis Epic", "Jogo grátis da semana"),
          row("bolao", "⚽ Bolão", "Bolão manual e automático da rodada"),
          row("alerta", "🔔 Alerta de jogo", "Aviso no PV do jogo do seu time"),
          row("menugamer", "🎮 Menu Gamer", "Promoções, squad, torneio & mangá"),
          row("wishlist", "🎮 Minha wishlist", "Jogos que você quer em promoção"),
          row("menufutebol", "⚽ Menu Futebol", "Ao vivo, tabela, artilharia & bolão"),
          row("menuloja", "🛍️ Loja & Ofertas", "Catálogo Pix, achadinhos & renovação"),
          row("loja", "🛒 Loja", "Produtos e checkout Pix"),
        ],
      },
    ],
  };

  // Perfil sem o módulo (ex.: demo/aluguel sem club) não mostra a aba nem o
  // atalho na lista tocável. No padrão/club todos os módulos estão ligados
  // e a lista sai idêntica à de sempre.
  const ROW_MODULES = {
    menuclube: "club", casalzaum: "club", regras: "club", grupos: "club", vip: "club",
    jogos: "jogos", menuia: "ia", menumidias: "midia",
    epicgratis: "gamer", menugamer: "gamer", wishlist: "gamer",
    bolao: "futebol", alerta: "futebol", menufutebol: "futebol",
    menuloja: "dinheiro", loja: "dinheiro",
  };
  payload.sections = payload.sections
    .map((section) => ({
      ...section,
      rows: section.rows.filter((r) => {
        const command = r.rowId.slice(p.length);
        const mod = ROW_MODULES[command];
        return !mod || isModuleEnabled(mod);
      }),
    }))
    .filter((section) => section.rows.length > 0);

  return payload;
}
