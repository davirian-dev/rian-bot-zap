import path from "node:path";
import { ASSETS_DIR, BOT_NAME, PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import { readMore } from "../../utils/index.js";

export function menuClubeMessage(groupJid) {
  const p = getPrefix(groupJid);

  return `╭━━⪩ 👑 CLUB CASALZAUM & VIP ⪨━━${readMore()}
▢
▢ • ${BOT_NAME}
▢ • Guias Oficiais, Criadores & Conteúdos
▢
╰━━─「👑」─━━

╭━━⪩ 📋 ENTRADA, GUIAS & SEGURANÇA ⪨━━
▢
▢ • ${p}casalzaum ➔ Apresentação dos ADMs Davi & Mari com foto e redes
▢ • ${p}comofunciona ➔ Explica a Portaria e como entrar no Grupo Principal
▢ • ${p}triagem ➔ Menu de entrada e cadastro no Clube
▢ • ${p}regras ➔ Regulamento oficial, sigilo e convivência
▢ • ${p}pv ➔ O que fazer se alguém invadir seu privado (print, bloqueio e ADMs)
▢ • ${p}meioliberal ➔ Intuito do grupo, dicas para casais/solteiros e glossário
▢ • ${p}saude ➔ Prevenção de IST, PrEP/PEP e cuidado íntimo
▢ • ${p}privacidade ➔ Guia de proteção e 2FA no WhatsApp
▢ • ${p}grupos ➔ Conheça os 12 subgrupos temáticos da comunidade
▢ • ${p}planos ➔ Valores de adesão (solteiros) e chave PIX
▢ • ${p}eventos ➔ Próximo grande evento em Salvador e região
▢ • ${p}roteiro ➔ Dicas de motéis e privacidade
▢ • ${p}site ➔ Links oficiais, portal e redes sociais
▢ • ${p}indicar ➔ Indique amigos para o Club Casalzaum
▢ • ${p}suporte ➔ Fale com o suporte oficial
▢ • ${p}atendente ➔ Pausa a automação no PV e chama atendimento humano
▢ • ${p}denunciar [motivo] ➔ Responda uma mensagem para denunciar à moderação
▢
╰━━─「🛡️」─━━

╭━━⪩ 🎬 CRIADORES & COMUNIDADE ⪨━━
▢
▢ • ${p}perfil ➔ Ficha, patente, XP, moedas e selo ✅ Verificado
▢ • ${p}perfil completo ➔ Tudo: rankings, sequência e visto por último
▢ • ${p}aniversario DD/MM/AAAA ➔ Salva seu aniversário na ficha
▢ • ${p}setperfil ➔ Cadastra sua ficha fixa de criador/pronomes
▢ • ${p}praiou ➔ Praiou 20/12 Itapuã: contagem e presença
▢ • ${p}loja ➔ Loja no WhatsApp: catálogo e checkout Pix
▢ • ${p}menuloja ➔ Loja, achadinhos e renovação
▢ • ${p}sorteio ➔ Sorteia entre os confirmados do Praiou
▢ • ${p}buscar [cidade/nicho] ➔ Encontra criadores cadastrados
▢ • ${p}collab [texto] ➔ Destaca chamada para gravação ou RT/SFS
▢ • ${p}vitrine [teaser] ➔ Vitrine relâmpago de criadores com reações
▢ • ${p}festa [texto] ➔ Divulga festas e rolês liberais com lista de presença
▢ • ${p}encontro [texto] ➔ Card de apresentação para casais e solteiras
▢ • ${p}contoerotico [texto/anonimo] ➔ Publica ou sorteia contos eróticos +18
▢ • ${p}legenda ➔ Gerador de legendas e posts VIP
▢ • ${p}rankativos ➔ Top 10 membros mais ativos da semana
▢ • ${p}apresentar ➔ Se apresente pro grupo
▢ • ${p}bio ➔ Sua frase no Club
▢ • ${p}perfis ➔ Quem é quem no grupo (casais, solteiras, solteiros)
▢ • ${p}atividades ➔ Quem mais fala no grupo
▢
╰━━─「🎬」─━━

╭━━⪩ ⭐ XP, MOEDAS & BRINCADEIRAS ⪨━━
▢
▢ • ${p}level ➔ Seu nível XP e quanto falta pro próximo
▢ • ${p}rank ➔ Top 10 XP do grupo
▢ • ${p}carteira ➔ Suas moedas do Club
▢ • ${p}trabalhar ➔ Ganha 10–50 moedas (1x por hora)
▢ • ${p}roleta [valor] ➔ Aposta moedas: dobra ou perde
▢ • ${p}trocar destaque ➔ 500 moedas = destaque no Jornal
▢ • ${p}quemtem ➔ Brincadeira: quem tem...? (sorteio no grupo)
▢ • ${p}ensinar gatilho = resposta ➔ Ensina o bot a responder
▢ • ${p}daily ➔ Recompensa diária de moedas
▢ • ${p}pescar ➔ Pesque e ganhe moedas (1x por hora)
▢
╰━━─「⭐」─━━

╭━━⪩ 🔞 CASALZAUM VIP & CONTEÚDOS ⪨━━
▢
▢ • ${p}vip ➔ Cardápio completo de conteúdos sem censura
▢ • ${p}kamaclub ➔ Links oficiais do App KamaClub & Club Casalzaum
▢ • ${p}pack3 ➔ Acesso rápido à degustação especial
▢ • ${p}pix10 ➔ PIX rápido de R$ 10 para 1 vídeo avulso
▢ • ${p}pix69 ➔ PIX de R$ 69,90 para o VIP Telegram Vitalício
▢ • ${p}mimo ➔ Pix anônimo e mimos via LivePix (100% sigilo)
▢ • ${p}ebooks ➔ Biblioteca de e-books e manuais oficiais
▢ • ${p}acervo ➔ Mega Acervo Digital VIP (+68 categorias por R$ 9,90)
▢ • ${p}webhooks ➔ Central de Webhooks e fluxos de redes sociais
▢
╰━━─「🔞」─━━

👉 Voltar ao início: *${p}menu* | Jogos: *${p}jogos* | IA: *${p}menuia* | Mídias: *${p}menumidias*`;
}

export default {
  name: "menuclube",
  description: "Aba completa do Club Casalzaum: guias, regras, criadores e conteúdos VIP",
  commands: ["menuclube", "clube"],
  usage: `${PREFIX}menuclube`,
  handle: async ({ remoteJid, sendSuccessReact, sendImageFromFile }) => {
    await sendSuccessReact();
    await sendImageFromFile(
      path.join(ASSETS_DIR, "images", "takeshi-bot.png"),
      `\n\n${menuClubeMessage(remoteJid)}`
    );
  },
};
