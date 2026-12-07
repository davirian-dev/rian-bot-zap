/**
 * Menu do bot
 *
 * @author Dev Gui
 */
import pkg from "../package.json" with { type: "json" };
import { BOT_NAME } from "./config.js";
import { getPrefix } from "./utils/database.js";
import { readMore } from "./utils/index.js";

export function menuMessage(groupJid) {
  const date = new Date();

  const prefix = getPrefix(groupJid);

  return `╭━━⪩ BEM VINDO! ⪨━━${readMore()}
▢
▢ • ${BOT_NAME}
▢ • Data: ${date.toLocaleDateString("pt-br")}
▢ • Hora: ${date.toLocaleTimeString("pt-br")}
▢ • Prefixo: ${prefix}
▢ • Versão: ${pkg.version}
▢
╰━━─「🪐」─━━

╭━━⪩ 🧭 NAVEGAÇÃO RÁPIDA ⪨━━
▢
▢ • ${prefix}menu ➔ Menu completo de membros
▢ • ${prefix}comousar ➔ Guia passo a passo de como usar o bot e os jogos
▢ • ${prefix}exemplos ➔ Menu completo de Exemplos & Rich Messages
▢ • ${prefix}jogos ➔ Aba exclusiva de Jogos, Cassino e Brincadeiras
▢ • ${prefix}menuadmin ➔ Aba exclusiva da Moderação e Segurança
▢
╰━━─「🧭」─━━

╭━━⪩ 🔊 FIGURINHAS COM SOM & REAÇÕES (NOVO!) ⪨━━
▢
▢ • ${prefix}stickeraudio [música] ➔ Cria figurinha com som (audioStickerMessage)
▢ • ${prefix}as [música] ➔ Atalho rápido para figurinha com áudio
▢ • ${prefix}moldura ➔ Cerca uma mensagem com 12 figurinhas (moldura de gato)
▢ • ${prefix}cercar [opção] ➔ Cerca a mensagem marcada com figurinhas
▢ • ${prefix}rs [opção/quantia] ➔ Reage à mensagem marcada com figurinha
▢ • ${prefix}beijar [@membro] ➔ Dá um beijo picante no parceiro com figurinha
▢ • ${prefix}morder [@membro] ➔ Dá uma mordidinha gostosa com figurinha
▢ • ${prefix}abraco [@membro] ➔ Dá um abraço apertado com figurinha
▢
╰━━─「🔊」─━━

╭━━⪩ 🤖 EXEMPLOS INTERATIVOS (SPIDER API) ⪨━━
▢
▢ • ${prefix}exemplos (Lista todos os exemplos de mensagens)
▢ • ${prefix}enviar-botoes (Mensagem com botões interativos)
▢ • ${prefix}enviar-carrossel (Carrossel de cards / produtos)
▢ • ${prefix}enviar-lista (Lista suspensa interativa)
▢ • ${prefix}enviar-enquete (Enquete com opções de voto)
▢ • ${prefix}enviar-audio-de-arquivo (Áudio PTT gravado na hora)
▢ • ${prefix}enviar-video-de-arquivo (Vídeo com legenda)
▢ • ${prefix}enviar-sticker-de-arquivo (Figurinha estática/animada)
▢ • ${prefix}enviar-documento-de-arquivo (Envio de documento/PDF)
▢ • ${prefix}enviar-reels (Formato Reels interativo)
▢ • ${prefix}enviar-tabela (Tabela rich response)
▢ • ${prefix}enviar-codigo (Bloco de código syntax)
▢ • ${prefix}enviar-texto-colorido (Texto com destaque visual)
▢ • ${prefix}enviar-latex (Fórmulas matemáticas LaTeX)
▢ • ${prefix}obter-dados-grupo (Estatísticas e metadados)
▢
╰━━─「📱」─━━

╭━━⪩ 🔥 ÁREA LIBERAL & FETICHES (CASALZAUM) ⪨━━
▢
▢ • ${prefix}dadoerotico (Rola dado erótico com ações ousadas)
▢ • ${prefix}fetiche (Descobre um fetiche aleatório ou secreto)
▢ • ${prefix}roleta-fetiches (Roleta de fetiches liberais)
▢ • ${prefix}batebola [@membro] (5 perguntas rápidas de fetiches X ou Y)
▢ • ${prefix}matchcollab (Sorteia dupla + enquete de parceria/collab)
▢ • ${prefix}forcahot (Jogo da forca com palavras quentes)
▢ • ${prefix}garrafahot (Gira a garrafa para desafio íntimo)
▢ • ${prefix}fariaounaofaria (Enquete interativa de limites)
▢ • ${prefix}drink (Roleta de shots e desafios etílicos)
▢ • ${prefix}ngl (Caixa de confissões anônimas no grupo)
▢ • ${prefix}pack3 (Acesso rápido à degustação especial)
▢
╰━━─「🔞」─━━

╭━━⪩ 👑 CLUB CASALZAUM ⪨━━
▢
▢ • ${prefix}triagem (Menu de entrada e cadastro)
▢ • ${prefix}comofunciona (Explica a Portaria e como entrar no Grupo Principal)
▢ • ${prefix}planos (Valores de adesão e chave PIX)
▢ • ${prefix}regras (Regulamento Oficial, Regra de Ouro do PV e Sigilo)
▢ • ${prefix}saude (Guia de cuidado, prevenção de IST, PrEP/PEP e higiene)
▢ • ${prefix}privacidade (Guia de proteção e 2FA no WhatsApp)
▢ • ${prefix}meioliberal (Entenda o meio liberal, dicas e glossário)
▢ • ${prefix}eventos (Próximo grande evento em Salvador e região)
▢ • ${prefix}site (Links oficiais, site e redes)
▢ • ${prefix}ebooks (Biblioteca de e-books e manuais)
▢ • ${prefix}acervo (Mega Acervo Digital VIP: +68 categorias por R$ 9,90)
▢ • ${prefix}grupos (Ecossistema dos 12 subgrupos)
▢ • ${prefix}roteiro (Dicas de motéis e privacidade)
▢ • ${prefix}legenda (Gerador de legendas e posts VIP)
▢ • ${prefix}indicar (Indique amigos para o Club Casalzaum)
▢ • ${prefix}suporte (Fale com o suporte oficial)
▢ • ${prefix}atendente (Pausa a automação no PV e chama humano)
▢ • ${prefix}denunciar [motivo] (Responda uma msg para denunciar à moderação)
▢ • ${prefix}membros (Admin: Controle de vencimentos 6M e 1 Ano)
▢
╰━━─「👑」─━━

╭━━⪩ 🔞 CASALZAUM OFC (VENDAS VIP) ⪨━━
▢
▢ • ${prefix}vip (Cardápio completo de conteúdos sem censura)
▢ • ${prefix}kamaclub (Links oficiais do App KamaClub & Club Casalzaum)
▢ • ${prefix}pix10 (PIX rápido de R$ 10 para 1 vídeo avulso)
▢ • ${prefix}pix69 (PIX de R$ 69,90 para o VIP Telegram Vitalício)
▢ • ${prefix}mimo (Pix Anônimo e Mimos via LivePix - 100% Sigilo)
▢ • ${prefix}webhooks (Central de Webhooks e fluxos de redes sociais)
▢
╰━━─「🔞」─━━

╭━━⪩ 🎮 JOGOS & BRINCADEIRAS (NOVO!) ⪨━━
▢
▢ 👉 *Dica:* Digite *${prefix}jogos* para ver o guia completo!
▢
▢ • ${prefix}forca (Jogo da Forca interativo em tempo real)
▢ • ${prefix}termo [hot] (Adivinhe a palavra de 5 letras com 🟩🟨⬛)
▢ • ${prefix}stop [hot] (Stop / Adedonha com letra e 6 categorias no chat)
▢ • ${prefix}salas (Jogos por link: Gartic Phone, StopotS e Termo)
▢ • ${prefix}quemtem [hot] (Enquete: Quem tem mais chances de...)
▢ • ${prefix}2v1m frase1, frase2, frase3 (Enquete de 2 Verdades e 1 Mentira)
▢ • ${prefix}historia [hot | frase | fim] (História coletiva no grupo)
▢ • ${prefix}qualfilme (Adivinhe o filme ou série pelos emojis)
▢ • ${prefix}velha (Jogo da Velha contra bot ou @membro)
▢ • ${prefix}adivinhe (Adivinhe o número de 1 a 100)
▢ • ${prefix}quiz (Desafio de conhecimentos gerais A, B, C, D)
▢ • ${prefix}ppt (Pedra, Papel ou Tesoura / Jokenpô)
▢ • ${prefix}eununca (Clássico Eu Nunca para votação)
▢ • ${prefix}cassino (Caça-níqueis apostando fichas virtuais)
▢ • ${prefix}roleta-cassino (Roleta Vermelho, Preto ou Verde 14x!)
▢ • ${prefix}raspadinha (Raspe a cartela digital da sorte)
▢ • ${prefix}cantada (Manda uma cantada ou xaveca alguém)
▢ • ${prefix}signo (Horóscopo do dia e conselho astral)
▢ • ${prefix}topfiel (Termômetro da fidelidade / golpista)
▢ • ${prefix}piada (Conta uma piada engraçada)
▢ • ${prefix}verdadeoudesafio (Verdade ou Desafio liberal)
▢ • ${prefix}desafiohot (Desafio liberal ousado)
▢ • ${prefix}quizliberal (Quiz +18 sobre regras, tabus e meio liberal)
▢ • ${prefix}confissao (Confissão/conto anônimo ou da rodada)
▢ • ${prefix}correio (Correio Elegante Anônimo no grupo ou PV)
▢ • ${prefix}gravapegapassa (Sorteia 3 membros: grava collab, pega ou passa)
▢ • ${prefix}duelo @usuario (Duelo rápido de sorte com prenda leve)
▢ • ${prefix}rankquiz (Ranking semanal de pontos dos quizzes)
▢ • ${prefix}jogosoff / ${prefix}jogoson (Opt-out para não ser sorteado em brincadeiras)
▢ • ${prefix}shippar (Calcula química de casal)
▢ • ${prefix}roleta (Gira roleta liberal)
▢ • ${prefix}bola8 [pergunta] (Bola 8 mágica responde seu futuro)
▢ • ${prefix}jogodavelha [@membro] (Jogo da velha interativo)
▢ • ${prefix}qualmusica (Adivinhe a música pelo trecho)
▢ • ${prefix}sortudo (Sorteia um membro aleatório no grupo)
▢ • ${prefix}voceprefere (Dilemas polêmicos de Você Prefere)
▢ • ${prefix}dado / ${prefix}beijar / ${prefix}abracar / ${prefix}tapa
▢ • ${prefix}socar / ${prefix}lutar / ${prefix}matar / ${prefix}jantar
▢ • ${prefix}reacoes (26 reações de anime em GIF animado!)
▢
╰━━─「🎡」─━━

╭━━⪩ 🤖 INTELIGÊNCIA ARTIFICIAL ⪨━━
▢
▢ • ${prefix}claude (Claude Haiku 5.5 — texto + imagem)
▢ • ${prefix}deepseek (Conversa profunda com DeepSeek V4)
▢ • ${prefix}deepseek41 (DeepSeek V4.1 Flash — texto + imagem)
▢ • ${prefix}glm (GLM 5.3 Flash — texto + imagem)
▢ • ${prefix}gpt56luna (GPT-5.6 Luna — texto + imagem)
▢ • ${prefix}gpt6 (GPT-6 Luna — texto + imagem)
▢ • ${prefix}qwen (Qwen3.8 Flash — texto + imagem)
▢ • ${prefix}qwen37 (Qwen3.7 Flash — texto + imagem)
▢ • ${prefix}gemini (IA Google Gemini)
▢ • ${prefix}gpt-5-mini (IA rápida e conversacional)
▢ • ${prefix}flux (Criação de imagens por IA - Flux)
▢ • ${prefix}recraft (Criação de imagens - Recraft V4.1 Flash)
▢ • ${prefix}recraft2 (Criação de imagens 1K - Recraft V4.1 Flash V2)
▢ • ${prefix}hyimage (Criação de imagens 1K - Tencent Hy Image 3.5)
▢ • ${prefix}ia-sticker (Cria figurinhas exclusivas por IA)
▢ • ${prefix}transcrever (Transcreve áudio para texto)
▢ • ${prefix}resumo (Resume em tópicos as últimas conversas do grupo com IA)
▢ • ${prefix}ia-esquecer (Apaga sua ficha de memória da IA no grupo)
▢ • ${prefix}tts (Transforma texto em áudio de voz)
▢ • ${prefix}vozlula (Áudio com voz de IA do Lula)
▢ • ${prefix}vozbolsonaro (Áudio com voz de IA do Bolsonaro)
▢ • ${prefix}vozneymar (Áudio com voz de IA do Neymar)
▢ • ${prefix}voznascimento / ${prefix}vozcapitao (Voz de IA do Capitão Nascimento)
▢ • ${prefix}vozgoku (Áudio com voz de IA do Goku)
▢ • ${prefix}vozisabela (Áudio com voz de IA da Isabela)
▢ • ${prefix}vozes (Lista de vozes de famosos disponíveis)
▢
╰━━─「🚀」─━━

╭━━⪩ 📥 DOWNLOADS ⪨━━
▢
▢ • ${prefix}play-audio (Baixa áudio e música)
▢ • ${prefix}play-video (Baixa vídeo do YouTube)
▢ • ${prefix}instagram (Baixa mídias do Instagram)
▢ • ${prefix}tik-tok (Baixa vídeos do TikTok sem marca)
▢ • ${prefix}tik-tok-audio (Baixa apenas o áudio de vídeos do TikTok)
▢ • ${prefix}facebook (Baixa vídeos do Facebook)
▢ • ${prefix}pinterest (Baixa fotos/vídeos do Pinterest)
▢ • ${prefix}xtwitter (Baixa vídeos do X / Twitter)
▢ • ${prefix}yt-mp3 (Converte YouTube para MP3)
▢ • ${prefix}yt-mp4 (Baixa YouTube em MP4)
▢
╰━━─「🎶」─━━

╭━━⪩ 🛠️ FERRAMENTAS & UTILITÁRIOS ⪨━━
▢
▢ • ${prefix}revelar (Revela texto/foto/vídeo/áudio de visualização única 1x)
▢ • ${prefix}gerar-link (Gera link direto para arquivos/fotos)
▢ • ${prefix}yt-search [busca] (Pesquisa vídeos no YouTube)
▢ • ${prefix}fake-chat (Simula print falso de conversa WhatsApp)
▢ • ${prefix}rename [nome] (Renomeia pacote de figurinha preservando áudio)
▢ • ${prefix}meu-lid (Descobre seu LID interno do WhatsApp)
▢ • ${prefix}clima [cidade] (Previsão do tempo e temperatura)
▢ • ${prefix}horoscopo [signo] (Horóscopo diário com imagem)
▢ • ${prefix}dolar (Cotação em tempo real de Dólar, Euro e Bitcoin)
▢ • ${prefix}letra [música] (Busca letra completa de qualquer música)
▢ • ${prefix}sticker (Cria figurinha de foto/vídeo)
▢ • ${prefix}toimage (Converte figurinha de volta para foto)
▢ • ${prefix}togif (Converte figurinha animada em GIF)
▢ • ${prefix}to-mp3 (Extrai áudio de qualquer vídeo)
▢ • ${prefix}efeitos-audio (8 efeitos de áudio: grave, esquilo, lento, eco, robô...)
▢ • ${prefix}mix 🔥+😈 (Combina 2 emojis em figurinha via Emoji Kitchen)
▢ • ${prefix}topdf [nome] (Converte uma imagem em arquivo PDF)
▢ • ${prefix}removebg (Remove fundo de imagem)
▢ • ${prefix}attp / ${prefix}ttp (Figurinhas animadas de texto)
▢ • ${prefix}brat / ${prefix}bratvid (Efeito Brat)
▢ • ${prefix}cep (Consulta endereço por CEP)
▢ • ${prefix}perfil (Estatísticas, nível de atividade e patente)
▢ • ${prefix}setperfil (Cadastra sua ficha fixa de criador/pronomes)
▢ • ${prefix}buscar [cidade/nicho] (Encontra criadores cadastrados)
▢ • ${prefix}collab [texto] (Destaca chamada para gravação ou RT/SFS)
▢ • ${prefix}vitrine [teaser] (Vitrine Relâmpago de criadores com reações)
▢ • ${prefix}festa [texto] (Divulga festas e rolês liberais com lista de presença)
▢ • ${prefix}encontro [texto] (Card de apresentação para casais e solteiras)
▢ • ${prefix}contoerotico [texto/anonimo] (Publica ou sorteia contos eróticos +18)
▢ • ${prefix}rankativos (Top 10 membros mais ativos da semana)
▢ • ${prefix}tubes (Jogo de quebra-cabeça de tubos)
▢ • ${prefix}info [comando] (Explica uso e detalhes de qualquer comando)
▢ • ${prefix}ping (Verifica latência e tempo de resposta)
▢
╰━━─「🚀」─━━

╭━━⪩ 🎨 CANVAS & EFEITOS ⪨━━
▢
▢ • ${prefix}procurado (Cartaz de Procurado / Wanted com a foto)
▢ • ${prefix}naodenemagua (Montagem meme "Não dê nem água")
▢ • ${prefix}lula (Efeito e montagem petista)
▢ • ${prefix}bolsonaro (Efeito e montagem Bolsonaro)
▢ • ${prefix}blur / ${prefix}contraste / ${prefix}inverter / ${prefix}gray
▢ • ${prefix}pixel / ${prefix}cadeia / ${prefix}rip / ${prefix}espelhar
▢
╰━━─「❇」─━━

╭━━⪩ 🛡️ MODERAÇÃO & ADMIN ⪨━━
▢
▢ • ${prefix}tema ➔ Muda o tema/cor/fundo do chat do grupo
▢ • ${prefix}antistickeraudio (1/0) ➔ Bloqueia figurinhas com áudio
▢ • ${prefix}saldo ➔ Mostra os créditos disponíveis na Spider X API
▢ • ${prefix}revelar ➔ Revela mídia/texto de visualização única (1x)
▢ • ${prefix}portaria ➔ Envia instruções da Portaria Oficial (Grupo de Espera)
▢ • ${prefix}aprovar ➔ Aprova membro e envia convite VIP
▢ • ${prefix}anuncio-vip ➔ Dispara comunicado oficial do Privacy
▢ • ${prefix}agendar-enquete ➔ Agenda enquete por tempo/horário ou respondendo uma
▢ • ${prefix}sorteio [qtd] [prêmio] ➔ Sorteia membros aleatórios do grupo
▢ • ${prefix}verificar @membro ➔ Envia passo a passo de validação +18 no PV
▢ • ${prefix}filtro on/off/add/listar ➔ Filtro automático de palavras proibidas
▢ • ${prefix}inativos [dias] ➔ Lista membros fantasmas sem interagir no grupo
▢ • ${prefix}configs ➔ Status das travas e proteções do grupo
▢
▢ 👉 *Painel Completo:* Digite *${prefix}menuadmin* para abrir todas as ferramentas!
▢
╰━━─「⭐」─━━`;
}
