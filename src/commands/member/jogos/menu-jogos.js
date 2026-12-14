import path from "node:path";
import { ASSETS_DIR, PREFIX, BOT_NAME } from "../../../config.js";
import { getPrefix } from "../../../utils/database.js";
import { readMore } from "../../../utils/index.js";

export function menuJogosMessage(groupJid) {
  const p = getPrefix(groupJid);

  return `╭━━⪩ 🎮 JOGOS & DIVERSÃO ⪨━━${readMore()}
▢
▢ • ${BOT_NAME}
▢ • Plataforma Oficial de Entretenimento
▢ • Club Casalzaum
▢
╰━━─「🎲」─━━

╭━━⪩ 🔞 JOGOS +18 & MEIO LIBERAL ⪨━━
▢
▢ • ${p}garrafahot ➔ Gira a Garrafa Hot e sorteia ações quentes entre 2 membros
▢ • ${p}faria ➔ Faria ou Não Faria? Dilemas e fetiches para o grupo votar
▢ • ${p}dadoerotico ➔ Rola 2 dados combinando uma ação e uma parte do corpo
▢ • ${p}fetiche ➔ Sorteia uma fantasia/fetiche picante (sem repetir!)
▢ • ${p}roleta-fetiches ➔ Radar de fetiches (Swing, Ménage, Tantra, Hotwife)
▢ • ${p}forcahot ➔ Jogo da Forca com palavras quentes do meio liberal
▢ • ${p}voceprefere ➔ O Que Você Prefere? Dilemas difíceis e escolhas picantes
▢ • ${p}verdadeoudesafio ➔ Verdades picantes ou desafios para esquentar a noite
▢ • ${p}desafiohot [@membro] ➔ Desafio liberal ousado para cumprir no grupo
▢ • ${p}quizliberal [A, B, C ou D] ➔ Quiz +18 sobre regras, tabus e vivência liberal
▢ • ${p}confissao [texto] ➔ Envia confissão/conto anônimo ou sorteia uma da rodada
▢ • ${p}correio @usuario [msg] ➔ Correio Elegante Anônimo (no grupo ou PV)
▢ • ${p}gravapegapassa ➔ Sorteia 3 membros: quem grava collab, pega no off ou passa?
▢ • ${p}batebola [@membro] ➔ Bate-Bola de Fetiches: 5 perguntas rápidas X ou Y
▢ • ${p}matchcollab [@u1 @u2] ➔ Match de Collabs com tema sugerido + enquete
▢ • ${p}vitrine [teaser] ➔ Vitrine Relâmpago de criadores para networking e reações
▢ • ${p}roleta ➔ Roleta do Casalzaum com prendas provocativas
▢ • ${p}drink ➔ Carta de receitas de drinks e coquetéis afrodisíacos
▢ • ${p}ngl ➔ Caixa de confissões anônimas no grupo
▢ • ${p}dinamica ➔ Dinâmica da Semana (+18): a de hoje e a grade Seg–Dom
▢ • ${p}flerteanonimo ➔ Flerte anônimo no grupo ou pelo PV do bot
▢ • ${p}roletahot ➔ Roleta quente: tema/fetiche ou prenda +18
▢
╰━━─「😈」─━━

╭━━⪩ 🕹️ JOGOS EM GRUPO ⪨━━
▢
▢ • ${p}forca [letra/palavra] ➔ Jogo da Forca com boneco ASCII em tempo real!
▢ • ${p}tubes ➔ Quebra-cabeça de organizar cores nos tubos!
▢ • ${p}termo [palavra | hot] ➔ Termo nativo de 5 letras com quadradinhos 🟩🟨⬛!
▢ • ${p}stop [hot] ➔ Stop / Adedonha no chat (modo clássico ou +18)
▢ • ${p}salas [gartic/stopots] ➔ Jogos por link no navegador (Gartic Phone, StopotS e Termo)
▢ • ${p}quemtem [hot] ➔ Enquete automática: Quem tem mais chances de...
▢ • ${p}2v1m f1, f2, f3 ➔ Cria enquete de 2 Verdades e 1 Mentira no grupo
▢ • ${p}historia [hot | frase | fim] ➔ História coletiva montada pelos membros
▢ • ${p}qualfilme [nome] ➔ Adivinhe o filme ou série pelos emojis! 🎬🍿
▢ • ${p}qualmusica [nome da música] ➔ Qual é a Música com Emojis! 🎧✨
▢ • ${p}velha [1-9] ➔ Jogo da Velha contra o bot ou desafie alguém (@membro)
▢ • ${p}bola8 [pergunta] ➔ Oráculo da Bola 8 Mágica responde tudo
▢ • ${p}sortudo ➔ Sorteia um membro aleatório do grupo para destaque/prêmio
▢ • ${p}adivinhe [número] ➔ Adivinhe o número secreto de 1 a 100 com dicas
▢ • ${p}quiz [A, B, C ou D] ➔ Perguntas de conhecimentos gerais, cultura pop e LGBTQIA+
▢ • ${p}rankquiz ➔ Ranking semanal de pontos do !quiz e !quizliberal
▢ • ${p}duelo @usuario ➔ Duelo rápido de sorte com prenda leve
▢ • ${p}jogosoff / ${p}jogoson ➔ Desativa ou ativa sua participação em sorteios de jogos
▢ • ${p}ppt [pedra/papel/tesoura] ➔ Disputa de Jokenpô contra o bot
▢ • ${p}eununca ➔ Perguntas do Eu Nunca (edição Club Casalzaum)
▢ • ${p}anagrama ➔ Desembaralha a palavra
▢ • ${p}cacapalavras ➔ Caça-palavras do Club
▢ • ${p}reacoes ➔ 26 reações de anime em GIF animado
▢
╰━━─「🎯」─━━

╭━━⪩ 🎰 CASSINO & APOSTAS ⪨━━
▢
▢ • ${p}cassino [fichas] ➔ Caça-níqueis (7️⃣, 💎, cerejas) com multiplicadores
▢ • ${p}roleta-cassino [cor] [fichas] ➔ Roleta clássica (Vermelho, Preto ou Verde 14x!)
▢ • ${p}raspadinha ➔ Raspe a cartela digital da sorte e ganhe bônus
▢ • ${p}dado [1-6] ➔ Jogue o dado da sorte e teste seu palpite
▢
╰━━─「🎲」─━━

╭━━⪩ 🔥 DINÂMICAS & FLERTE ⪨━━
▢
▢ • ${p}shippar [@user1 @user2] ➔ Calcula a química e compatibilidade de casal
▢ • ${p}cantada [@alguém] ➔ Manda uma cantada inteligente, engraçada ou sedutora
▢ • ${p}topfiel [@alguém] ➔ Termômetro da fidelidade e veredito do golpe
▢ • ${p}signo [seu signo] ➔ Horóscopo do dia, sorte e conselho astral
▢ • ${p}piada ➔ Conta uma piada para animar o grupo
▢ • ${p}abracar / ${p}beijar / ${p}tapa ➔ Ações de interação direta
▢ • ${p}beijar-hot / ${p}morder [@membro] ➔ Ações picantes com figurinha
▢ • ${p}socar / ${p}lutar / ${p}matar / ${p}jantar ➔ Interações divertidas com figurinha/GIF
▢ • ${p}casamento [@membro] ➔ Casa com alguém do grupo
▢ • ${p}metadinha ➔ Ideia de foto de casal pra perfil
▢
╰━━─「🌶️」─━━

╭━━⪩ 🎮 GAMER & PROMOÇÕES ⪨━━
▢
▢ • ${p}epicgratis ➔ Jogos grátis da semana na Epic Games
▢ • ${p}promojogo [jogo] ➔ Top promoções de jogos PC
▢ • ${p}steam [jogo] ➔ Preço, nota e jogadores online na Steam
▢ • ${p}jogo [nome] / ${p}live [canal] ➔ Ficha do jogo (RAWG) e live da Twitch
▢ • ${p}wishlist add [jogo] ➔ Aviso no PV quando baixar de preço ou ficar grátis
▢ • ${p}aovivo / ${p}jogoshoje / ${p}tabela ➔ Futebol ao vivo, jogos do dia e classificação
▢ • ${p}brasileirao ➔ Jogos do Brasileirão (hoje ou próxima rodada)
▢ • ${p}artilharia [liga] / ${p}proximojogo [time] / ${p}ultimosjogos [time] ➔ Artilharia, próximo jogo e últimos resultados
▢ • ${p}minecraft [ip] / ${p}pokemon [nome] / ${p}fortnite ➔ Servidor MC, Pokédex e loja Fortnite
▢ • ${p}aptoide [app] ➔ Busca APK Android (link direto)
▢ • ${p}anime [nome] / ${p}manga [nome] ➔ Ficha de anime/mangá e onde assistir/ler
▢ • ${p}menugamer / ${p}menufutebol ➔ Menus gamer e futebol completos
▢ • ${p}bolao ➔ Bolão do grupo (manual + automático da rodada)
▢ • ${p}alerta time [time] / ${p}ondepassa [time] ➔ Aviso no PV do seu time e onde passa o jogo
▢ • ${p}torneio ➔ Campeonato mata-mata (eFootball / EA FC)
▢ • ${p}squad ➔ Monta lobby/fila pra jogar em grupo
▢ • ${p}sorteartimes ➔ Divide jogadores em 2 times (x5/x4)
▢ • ${p}quizgamer ➔ Quiz gamer com placar no grupo
▢ • ${p}jogosgratis / ${p}promogamer ➔ Jogos grátis e ofertas PC
▢
╰━━─「🎮」─━━

╭━━⪩ 📖 COMO USAR OS JOGOS ⪨━━
▢
▢ • *Votação no grupo:* mande *${p}eununca*, *${p}faria* ou *${p}voceprefere* e reaja com os emojis da mensagem.
▢ • *Desafios & Roletas:* mande *${p}vod*, *${p}roleta*, *${p}fetiche* ou *${p}desafiohot @membro* (sem repetir perguntas!).
▢ • *Jogos de turno:* inicie com *${p}forca*, *${p}velha*, *${p}quiz* ou *${p}adivinhe* e jogue enviando seu palpite (ex.: *${p}forca a*, *${p}velha 5*).
▢ • *Guia completo do bot:* digite *${p}comousar*
▢
╰━━─「📖」─━━

💡 *Dica:* Todos os jogos são 100% gratuitos e funcionam tanto aqui no grupo quanto no privado! Divirtam-se! 🥂✨

👉 Voltar ao início: *${p}menu* | Clube: *${p}menuclube* | IA: *${p}menuia* | Mídias: *${p}menumidias*`;
}

export default {
  name: "jogos",
  description: "Aba exclusiva com todos os jogos, apostas e brincadeiras do bot",
  commands: ["jogos", "games", "brincadeiras", "diversao"],
  usage: `${PREFIX}jogos`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendSuccessReact, sendImageFromFile }) => {
    await sendSuccessReact();
    await sendImageFromFile(
      path.join(ASSETS_DIR, "images", "takeshi-bot.png"),
      `\n\n${menuJogosMessage(remoteJid)}`
    );
  }
};

// aviso IA no menu: respostas automáticas podem usar IA, moderação humana decide
