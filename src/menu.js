/**
 * Menu principal (Hub enxuto + Abas temáticas)
 *
 * @author Davi Rian & Dev Gui
 */
import pkg from "../package.json" with { type: "json" };
import { BOT_NAME } from "./config.js";
import { getPrefix } from "./utils/database.js";
import { readMore } from "./utils/index.js";

export function menuMessage(groupJid) {
  const date = new Date();
  const prefix = getPrefix(groupJid);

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
