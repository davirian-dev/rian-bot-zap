/**
 * Menu principal (Hub enxuto + Abas temáticas)
 *
 * @author Davi Rian & Dev Gui
 */
import pkg from "../package.json" with { type: "json" };
import { ACTIVE_PROFILE, BOT_EMOJI, BOT_NAME, isModuleEnabled } from "./config.js";
import { getPrefix } from "./utils/database.js";
import { readMore } from "./utils/index.js";

export function menuMessage(groupJid) {
  const date = new Date();
  const prefix = getPrefix(groupJid);
  const dateStr = date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const timeStr = date.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const footerTip = (
    ACTIVE_PROFILE.menu?.footerTip ||
    "Digite *{prefix}info [comando]* para ver como usar qualquer comando específico."
  ).replaceAll("{prefix}", prefix);

  if (ACTIVE_PROFILE.menu?.style === "club" || isModuleEnabled("club")) {
    const clubExtraTabs = [];
    if (isModuleEnabled("futebol")) {
      clubExtraTabs.push(`▢ • *${prefix}menufutebol* ➔ Futebol, Jogos, Tabelas, Bolão & Torneio`);
    }
    if (isModuleEnabled("gamer")) {
      clubExtraTabs.push(`▢ • *${prefix}menugamer* ➔ Jogos Grátis, Ofertas, Squad, Quiz & Torneio`);
    }
    const clubExtraBlock = clubExtraTabs.length ? `${clubExtraTabs.join("\n")}\n` : "";

    return `╭━━⪩ ${BOT_EMOJI} ${BOT_NAME.toUpperCase()} ⪨━━${readMore()}
▢
▢ • Data: ${dateStr} | Hora: ${timeStr}
▢ • Prefixo: *${prefix}* | Versão: ${pkg.version}
▢
╰━━─「🪐」─━━

╭━━⪩ 🧭 ABAS DO MENU (ESCOLHA UM TEMA) ⪨━━
▢
▢ • *${prefix}menuclube* ➔ Club Casalzaum, Guias, Criadores & VIP
${clubExtraBlock}▢ • *${prefix}jogos* ➔ Jogos +18, Em Grupo, Cassino & Dinâmicas
▢ • *${prefix}menuia* ➔ Inteligência Artificial, Imagens & Vozes
▢ • *${prefix}menumidias* ➔ Downloads, Figurinhas, Áudio & Ferramentas
▢ • *${prefix}menuadmin* ➔ Painel de Moderação, Segurança & Dono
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

💡 *Dica:* ${footerTip}`;
  }

  const extraTabs = [];
  if (isModuleEnabled("futebol")) {
    extraTabs.push(`▢ • *${prefix}menufutebol* ➔ Futebol, Jogos & Tabelas`);
  }
  if (isModuleEnabled("gamer")) {
    extraTabs.push(`▢ • *${prefix}menugamer* ➔ Comandos & Utilidades Gamer`);
  }
  if (isModuleEnabled("jogos")) {
    extraTabs.push(`▢ • *${prefix}jogos* ➔ Jogos em Grupo, Cassino & Dinâmicas`);
  }
  if (isModuleEnabled("ia")) {
    extraTabs.push(`▢ • *${prefix}menuia* ➔ Inteligência Artificial, Imagens & Vozes`);
  }
  if (isModuleEnabled("midia")) {
    extraTabs.push(`▢ • *${prefix}menumidias* ➔ Downloads, Figurinhas, Áudio & Ferramentas`);
  }
  const extraTabsBlock = extraTabs.length ? `${extraTabs.join("\n")}\n` : "";

  const shortcuts = [];
  if (isModuleEnabled("midia")) {
    shortcuts.push(`▢ • ${prefix}sticker / ${prefix}stickeraudio ➔ Criar figurinha (foto, vídeo ou com som)`);
    shortcuts.push(`▢ • ${prefix}play / ${prefix}playvideo ➔ Baixar música ou vídeo do YouTube`);
  }
  if (isModuleEnabled("ia")) {
    shortcuts.push(`▢ • ${prefix}ia ➔ Perguntar ou conversar com a Inteligência Artificial`);
  }
  shortcuts.push(`▢ • ${prefix}antilink ➔ Ativar/desativar proteção contra links no grupo`);
  shortcuts.push(`▢ • ${prefix}ban / ${prefix}marcar ➔ Moderação e marcação de membros`);

  return `╭━━⪩ ${BOT_EMOJI} ${BOT_NAME.toUpperCase()} ⪨━━${readMore()}
▢
▢ • Data: ${dateStr} | Hora: ${timeStr}
▢ • Prefixo: *${prefix}* | Versão: ${pkg.version}
▢
╰━━─「⚡」─━━

╭━━⪩ 🧭 ABAS DO MENU (ESCOLHA UM TEMA) ⪨━━
▢
${extraTabsBlock}▢ • *${prefix}menuadmin* ➔ Painel de Moderação, Segurança & Dono
▢
╰━━─「🧭」─━━

╭━━⪩ ⭐ MAIS USADOS NO GRUPO ⪨━━
▢
${shortcuts.join("\n")}
▢
╰━━─「⭐」─━━

💡 *Dica:* ${footerTip}`;
}
