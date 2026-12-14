import path from "node:path";
import { ASSETS_DIR, BOT_NAME, PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import { readMore } from "../../utils/index.js";

export function menuMidiasMessage(groupJid) {
  const p = getPrefix(groupJid);

  return `╭━━⪩ 📥 MÍDIAS, FIGURINHAS & FERRAMENTAS ⪨━━${readMore()}
▢
▢ • ${BOT_NAME}
▢ • Downloads, Stickers, Áudio, Utilitários & Canvas
▢
╰━━─「🎬」─━━

╭━━⪩ 📥 DOWNLOADS ⪨━━
▢
▢ • ${p}play [música] ➔ Baixa áudio/música do YouTube
▢ • ${p}playvideo [busca] ➔ Baixa vídeo do YouTube
▢ • ${p}yt-mp3 [link] ➔ Converte YouTube para MP3
▢ • ${p}yt-mp4 [link] ➔ Baixa YouTube em MP4
▢ • ${p}yt-search [busca] ➔ Pesquisa vídeos no YouTube
▢ • ${p}instagram [link] ➔ Baixa fotos e Reels do Instagram
▢ • ${p}tiktok [link] ➔ Baixa vídeo do TikTok
▢ • ${p}tik-tok / ${p}tik [link] ➔ Baixa vídeos do TikTok sem marca d'água
▢ • ${p}tik-tok-audio [link] ➔ Baixa apenas o áudio do TikTok
▢ • ${p}facebook [link] ➔ Baixa vídeos do Facebook
▢ • ${p}pinterest [busca/link] ➔ Baixa fotos e vídeos do Pinterest
▢ • ${p}xtwitter [link] ➔ Baixa vídeos do X / Twitter
▢ • ${p}aptoide [app] ➔ Busca APK Android na Aptoide (link direto)
▢ • ${p}uptodown [app] ➔ Busca APK/jogo na Uptodown
▢ • ${p}apkmirror [app] ➔ Busca APK na APKMirror (versões antigas)
▢ • ${p}apkpure [app] ➔ Busca APK no APKPure (só original)
▢ • ${p}fdroid [app] ➔ Busca app código aberto no F-Droid (link direto)
▢
╰━━─「🎶」─━━

╭━━⪩ 🔊 FIGURINHAS & ÁUDIO ⪨━━
▢
▢ • ${p}sticker ➔ Cria figurinha de foto ou vídeo
▢ • ${p}stickeraudio [música] ➔ Cria figurinha com som (atalho: ${p}as)
▢ • ${p}rename [nome] ➔ Renomeia pacote de figurinha preservando áudio
▢ • ${p}attp / ${p}ttp [texto] ➔ Figurinhas de texto (animada / estática)
▢ • ${p}brat / ${p}bratvid [texto] ➔ Figurinha no estilo Brat
▢ • ${p}mix 🔥+😈 ➔ Combina 2 emojis em figurinha (Emoji Kitchen)
▢ • ${p}moldura ➔ Cerca uma mensagem com 12 figurinhas (moldura de gato)
▢ • ${p}cercar [opção] ➔ Cerca a mensagem marcada com figurinhas
▢ • ${p}rs [opção] ➔ Reage à mensagem marcada com figurinha
▢ • ${p}toimage ➔ Converte figurinha de volta para foto
▢ • ${p}togif ➔ Converte figurinha animada em GIF
▢ • ${p}to-mp3 ➔ Extrai áudio de qualquer vídeo
▢ • ${p}efeitos-audio ➔ 8 efeitos de áudio (grave, esquilo, lento, eco, robô...)
▢
╰━━─「🔊」─━━

╭━━⪩ 🛠️ UTILITÁRIOS ⪨━━
▢
▢ • ${p}gerar-link ➔ Gera link direto para arquivos e fotos
▢ • ${p}removebg ➔ Remove o fundo de uma imagem
▢ • ${p}topdf [nome] ➔ Converte uma imagem em arquivo PDF
▢ • ${p}fake-chat ➔ Simula print falso de conversa no WhatsApp
▢ • ${p}clima [cidade] ➔ Previsão do tempo e temperatura
▢ • ${p}horoscopo [signo] ➔ Horóscopo diário com imagem
▢ • ${p}dolar ➔ Cotação em tempo real de Dólar, Euro e Bitcoin
▢ • ${p}letra [música] ➔ Busca letra completa de qualquer música
▢ • ${p}anime [nome] ➔ Ficha de anime com capa, nota e sinopse
▢ • ${p}dorama [nome] ➔ Ficha de dorama com capa e sinopse
▢ • ${p}gimage [tema] ➔ Busca e manda uma imagem do tema
▢ • ${p}googlesearch [tema] ➔ Pesquisa com resultados e links
▢ • ${p}cep / ${p}ddd [número] ➔ Consulta endereço por CEP ou cidades do DDD
▢ • ${p}cnpj [número] ➔ Consulta empresa pelo CNPJ
▢ • ${p}feriados ➔ Feriados nacionais que ainda vêm
▢ • ${p}github [usuario/repo] ➔ Ficha de repo/usuário do GitHub
▢ • ${p}rota [origem] - [destino] ➔ Distância e tempo de carro
▢ • ${p}checarlink [link] ➔ Checa se o link é malicioso/suspeito
▢ • ${p}status ➔ Sites do dono no ar? (online, HTTP, tempo)
▢ • ${p}ssl [dominio] ➔ Validade do certificado SSL (sem domínio = sites do dono)
▢ • ${p}pagespeed [site] ➔ Nota mobile do PageSpeed (performance/SEO)
▢ • ${p}meu-lid ➔ Descobre seu LID interno do WhatsApp
▢ • ${p}info [comando] ➔ Explica uso e detalhes de qualquer comando
▢ • ${p}ping ➔ Verifica latência e tempo de resposta do bot
▢ • ${p}linkgp ➔ Link de convite do grupo
▢ • ${p}react 🔥 ➔ Reage na mensagem respondida
▢ • ${p}resultado ➔ Resultado da Mega-Sena
▢ • ${p}toimg ➔ Figurinha virada imagem
▢ • ${p}figuperfil [@membro] ➔ Foto de perfil de quem marcar
▢ • ${p}guardar [recado] ➔ Guarda um recado pra lembrar depois
▢ • ${p}nota ➔ Notas fixas do grupo
▢ • ${p}noticias [tema] ➔ Notícias do tema
▢ • ${p}ocr ➔ Lê texto de imagem (responda a imagem)
▢ • ${p}operadora [número] ➔ Descobre a operadora pelo número
▢
╰━━─「🛠️」─━━

╭━━⪩ 🎨 CANVAS & EFEITOS DE FOTO ⪨━━
▢
▢ • ${p}procurado ➔ Cartaz de Procurado / Wanted com a foto
▢ • ${p}naodenemagua ➔ Montagem meme "Não dê nem água"
▢ • ${p}lula / ${p}bolsonaro ➔ Montagens políticas com a foto
▢ • ${p}blur / ${p}contraste / ${p}inverter / ${p}gray ➔ Filtros visuais
▢ • ${p}pixel / ${p}cadeia / ${p}rip / ${p}espelhar ➔ Efeitos divertidos
▢ • ${p}qc [texto] ➔ Citação estilo conversa
▢
╰━━─「🎨」─━━

👉 Voltar ao início: *${p}menu* | Clube: *${p}menuclube* | Jogos: *${p}jogos* | IA: *${p}menuia*`;
}

export default {
  name: "menumidias",
  description: "Aba completa de downloads, figurinhas com som, áudio, utilitários e canvas",
  commands: ["menumidias", "midias"],
  usage: `${PREFIX}menumidias`,
  handle: async ({ remoteJid, sendSuccessReact, sendImageFromFile }) => {
    await sendSuccessReact();
    await sendImageFromFile(
      path.join(ASSETS_DIR, "images", "takeshi-bot.png"),
      `\n\n${menuMidiasMessage(remoteJid)}`
    );
  },
};
