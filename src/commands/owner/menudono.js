import { BOT_NAME, PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import { isBotOwner } from "../../middlewares/index.js";
import { readMore } from "../../utils/index.js";
import { ACTIVE_PROFILE } from "../../config/profile.js";

/**
 * Menu do dono: lista os comandos escondidos/de dono/risco que não aparecem
 * nos menus de membro/admin. Só o dono do bot vê — e só no PV.
 * Em grupo, a lista vai pro privado do dono, nunca despeja no grupo.
 */
export function menuDonoMessages(groupJid) {
  const p = getPrefix(groupJid);

  const parte1 = `╭━━⪩ 👑 MENU DO DONO ⪨━━${readMore()}
▢
▢ • ${BOT_NAME}
▢ • Comandos escondidos — só tu vês isto, e só no PV
▢
╰━━─「👑」─━━

╭━━⪩ 👑 DONO & CONTROLE DO BOT ⪨━━
▢
▢ • ${p}menudono ➔ Este menu (só dono, só PV)
▢ • ${p}exec [comando] ➔ Terminal da VPS pelo WhatsApp
▢ • ${p}aluguel [dias/status/remover] ➔ Aluguel do bot por grupo
▢ • ${p}aluguel preco [valor/dia] ➔ Preço da renovação Pix (!renovar)
▢ • ${p}on / ${p}off ➔ Ativa/desativa o bot no grupo
▢ • ${p}set-prefix [prefixo] ➔ Muda o prefixo dos comandos
▢ • ${p}set-menu-image ➔ Altera a imagem do menu do bot
▢ • ${p}set-menu-gif ➔ Altera o GIF/vídeo do menu do bot
▢ • ${p}fotobot / ${p}set-foto ➔ Foto de perfil do próprio bot
▢ • ${p}temachat [cor/fundo] ➔ Tema do chat do grupo
▢ • ${p}limites [status/geral N/consulta N/grupo off] ➔ Limite de uso de comandos (cota/spam)
▢
╰━━─「👑」─━━

╭━━⪩ ⚠️ ESCONDIDOS & RISCO ⪨━━
▢
▢ • ${p}revelar ➔ Revela visualização única (1x) respondida
▢ • ${p}debug-revelar ➔ Inspeciona a mensagem pro revelar
▢ • ${p}hidetag [texto] ➔ Marca todos escondido
▢ • ${p}divulgar ➔ Posta o convite do Club neste grupo
▢ • ${p}raw-message ➔ JSON bruto da mensagem respondida
▢
╰━━─「⚠️」─━━`;

  const parte2 = `╭━━⪩ 📣 OPERAÇÃO & BROADCAST ⪨━━
▢
▢ • ${p}chamar-perfil-pv ➔ Convite de ficha no PV (com pausa)
▢ • ${p}responder-pendentes ➔ IA responde quem tá sem resposta
▢ • ${p}ficha [nome, tipo, cidade, PV] ➔ Cria/edita ficha de membro
▢ • ${p}test-canal ➔ Dispara edição de teste no canal
▢ • ${p}testing ➔ Comando de testes do bot
▢
╰━━─「📣」─━━

╭━━⪩ 🔑 CHAVES & TOKENS ⪨━━
▢
▢ • ${p}set-gemini-api-key [chave] ➔ Chave da API do Gemini
▢ • ${p}setlinkertoken [token] ➔ Token da API do Linker
▢ • ${p}setspiderapitoken [token] ➔ Token da API do Spider X
▢ • RAWG_API_KEY no .env ➔ Liga o ${p}jogo (chave grátis em rawg.io/apidocs; na versão aluguel, chave própria do cliente)
▢ • TWITCH_CLIENT_ID/SECRET no .env ➔ Liga o ${p}live (app em dev.twitch.tv/console, exige 2FA; idem aluguel)
▢ • ${p}wishlist ➔ Aviso de preço só no PV de quem cadastrou (teto 10 jogos, 5 avisos/dia, checagem 11h/19h)
▢
╰━━─「🔑」─━━

╭━━⪩ 🧪 DEV & IDs ⪨━━
▢
▢ • ${p}deploy [projeto] ➔ Últimos deploys da Vercel (precisa VERCEL_TOKEN no .env)
▢ • ${p}status ➔ Sites + detalhe interno bot/VPS (membro só vê os sites)
▢ • ${p}get-group-id ➔ JID completo do grupo
▢ • ${p}list-newsletters ➔ Canais/newsletters e seus JIDs
▢ • ${p}resolver-canal [link] ➔ JID do canal pelo link/código
▢ • Perfil ativo: ${ACTIVE_PROFILE.id} (módulos: ${ACTIVE_PROFILE.modules.join(", ")})
▢ • Perfis multi-instância LIGADOS: sem BOT_PROFILE = tudo como sempre; BOT_PROFILE=club também é tudo (instância atual não muda)
▢ • Subir outra instância: clonar a pasta (auth/database/.env próprios, outro número), BOT_PROFILE=demo|aluguel|aluguel-pro|gamer|futebol no PM2, BOT_NAME="Rian Bot" p/ trocar o nome; testar !menu, um comando do perfil e um fora dele (responde 🔒)
▢ • Demo: tudo demonstrável sem Club/+18 e sem risco (revelar/hidetag/exec/pedidos desativados até pra ti); loja é vitrine, job Pix desligado
▢ • Aluguel básico = core/mídia/jogos; pro soma IA/futebol/gamer/dev/dinheiro; nome errado no BOT_PROFILE cai no padrao enxuto, nunca em tudo ligado
▢
╰━━─「🧪」─━━`;

  const parteDinheiro = `╭━━⪩ 💰 DINHEIRO: PIX, LOJA & AFILIADOS (SÓ DONO) ⪨━━
▢
▢ • ${p}pedidos ➔ Pedidos da loja/aluguel + total pago
▢ • ${p}pedidos status ➔ O que falta ativar (Pix/Shopee/ML/preço)
▢ • ${p}pedidos entregar [pedido-id] ➔ Marca entrega manual feita
▢ • ${p}produto add [Nome | preço | desc | digital/manual | entrega] ➔ Produto da loja (admin)
▢ • MERCADOPAGO_ACCESS_TOKEN no .env ➔ Liga checkout Pix (produção APP_USR- em mercadopago.com.br/developers/panel; conta precisa de chave Pix)
▢ • MERCADOPAGO_WEBHOOK_SECRET no .env ➔ Assinatura do webhook (painel MP > Webhooks)
▢ • Webhook local 127.0.0.1:3417/webhook/mercadopago ➔ Pra receber do MP: domínio/subdomínio HTTPS + reverse proxy pra essa porta e MERCADOPAGO_WEBHOOK_URL=https://.../webhook/mercadopago; sem isso, polling de 60s confirma igual
▢ • SHOPEE_AFFILIATE_APP_ID/SECRET no .env ➔ Liga ${p}oferta auto (Shopee Afiliados)
▢ • ML afiliado ➔ Sem API: gera link /sec/ no painel e cadastra com ${p}oferta add
▢ • ⚠️ VirusTotal (${p}checarlink): chave grátis proíbe uso comercial — na versão aluguel, chave paga do cliente ou tirar o comando
▢ • FutGamer (mesma instância, namespace separado): adicionar o número nos grupos, pegar o JID com ${p}get-group-id em cada sala, listar em database/futgamer-groups.json e ligar flags.xp=true; Giro: PROMO_GAMER_FUTEBOL_JIDS no .env; Jornal: FUTGAMER_JORNAL_ENABLED=1 (domingo 19h). Sem isso, nada envia nem conta XP
▢ • ⚠️ Risco comercial: token de produção cobra de verdade (taxa MP por Pix, estorno é manual no painel); na versão aluguel, cada cliente usa a conta/token dele; entrega digital fica em database/dinheiro.json (fora do Git, não compartilhar)
▢
╰━━─「💰」─━━`;

  const parte3 = `╭━━⪩ 🤖 VARIANTES DE IA (FORA DO MENU PÚBLICO) ⪨━━
▢
▢ • ${p}deepseek-v4-1 [pergunta] ➔ DeepSeek V4.1 Flash
▢ • ${p}glm-5-3 [pergunta] ➔ GLM 5.3 Flash
▢ • ${p}gpt-6-luna [pergunta] ➔ GPT-6 Luna
▢ • ${p}qwen-3-8-flash [pergunta] ➔ Qwen3.8 Flash
▢ • ${p}recraft-v2 [descrição] ➔ Imagem Recraft V4.1 Flash V2
▢
╰━━─「🤖」─━━

💡 Todo comando do bot está em algum menu: membro, admin ou este aqui.`;

  return [parte1, parte2, parteDinheiro, parte3];
}

export default {
  name: "menudono",
  description: "Menu escondido do dono do bot (só dono, só no PV)",
  commands: ["menudono", "menuowner", "donosmenu"],
  usage: `${PREFIX}menudono (no PV do bot)`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, userLid, webMessage, socket, sendReply }) => {
    const ehDono = isBotOwner({ userLid }) || webMessage?.key?.fromMe;
    if (!ehDono) {
      // Silêncio: não revela que este menu existe.
      return;
    }

    const partes = menuDonoMessages(remoteJid);
    const ehGrupo = remoteJid?.endsWith("@g.us");

    if (!ehGrupo) {
      for (const parte of partes) {
        await sendReply(parte);
      }
      return;
    }

    // Em grupo nunca despeja a lista: manda no PV do dono.
    try {
      for (const parte of partes) {
        await socket.sendMessage(userLid, { text: parte });
      }
      await sendReply("📩 Mandei no teu PV, dono.");
    } catch {
      await sendReply("👑 Usa esse comando no meu PV.");
    }
  },
};
