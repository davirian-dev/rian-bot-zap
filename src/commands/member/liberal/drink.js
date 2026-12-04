import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const DRINKS = [
  {
    nome: "Margarita Picante com Pimenta Jalapeño",
    ingredientes: "Tequila prata, suco de limão fresco, licor Cointreau, xarope de agave e fatias de pimenta.",
    modo: "Bata tudo na coqueteleira com bastante gelo e sirva na taça com a borda de sal picante.",
    efeito: "Acende o fogo imediatamente e esquenta a conversa. Perfeito para quebrar o gelo!"
  },
  {
    nome: "Gin Tropical Afrodite",
    ingredientes: "Gin artesanal, Red Bull Tropical, fatias de laranja Bahia, ramo de alecrim e zimbro.",
    modo: "Monte direto na taça com bastante gelo cristalino, mexa suavemente com a colher bailarina.",
    efeito: "Refrescante, aromático e com efeito estimulante para uma noite que promete ir longe."
  },
  {
    nome: "Sex on the Beach Casalzaum",
    ingredientes: "Vodka premium, licor de pêssego, suco de laranja e xarope de cranberry.",
    modo: "Adicione os ingredientes em camadas com gelo para criar o degradê sensual vermelho e laranja.",
    efeito: "Doce, sedutor e clássico. O preferido das noites liberais descontraídas."
  },
  {
    nome: "Caipirinha Gourmet de Frutas Vermelhas com Cachaça Envelhecida",
    ingredientes: "Morangos frescos, amoras, framboesas, açúcar demerara e cachaça nobre amadeirada.",
    modo: "Macere suavemente as frutas com o açúcar no copo, complete com gelo moído e adicione a dose.",
    efeito: "Sabor marcante e afrodisíaco. Impossível tomar só uma taça!"
  },
  {
    nome: "Moscow Mule da Paixão",
    ingredientes: "Vodka, suco de limão taiti, xarope de gengibre caseiro, água com gás e espuma de gengibre.",
    modo: "Sirva na tradicional caneca de cobre bem gelada com a espuma fofa por cima e raspas de limão.",
    efeito: "Refrescância com a picância do gengibre, excelente termogênico natural."
  },
  {
    nome: "Pornstar Martini VIP",
    ingredientes: "Vodka de baunilha, polpa de maracujá fresco, licor Passoã, suco de limão e shot de espumante brut.",
    modo: "Bata tudo na coqueteleira com gelo, coe na taça coupe e sirva acompanhado do shot de espumante.",
    efeito: "Doce, cítrico e provocante — o drink oficial para começar a noite em alto nível."
  },
  {
    nome: "Negroni do Pecado",
    ingredientes: "Gin seco, Campari, vermute tinto doce e casca de laranja flambada.",
    modo: "Mexa os ingredientes no mixing glass com gelo grande e finalize espremendo o óleo da casca de laranja.",
    efeito: "Intenso, amargo na medida certa e com pegada adulta para quem gosta de clima forte."
  },
  {
    nome: "Cosmopolitan Sedutor",
    ingredientes: "Vodka cítrica, licor Cointreau, suco de cranberry e suco de limão siciliano.",
    modo: "Agite bem com gelo e faça dupla coagem para uma taça Martini bem gelada.",
    efeito: "Elegante, rosado e perigosamente fácil de beber."
  },
  {
    nome: "Clericot Afrodisíaco de Espumante",
    ingredientes: "Espumante rosé gelado, morangos, uvas verdes, kiwi, licor de laranja e folhas de hortelã.",
    modo: "Misture as frutas picadas com o licor na jarra com gelo e complete delicadamente com o espumante.",
    efeito: "Leve, festivo e perfeito para compartilhar a dois ou em grupo no esquenta."
  },
  {
    nome: "Espresso Martini da Madrugada",
    ingredientes: "Vodka, licor de café Kahlúa, café espresso recém-tirado e xarope simples.",
    modo: "Bata vigorosamente com gelo para formar a espuma cremosa e decore com 3 grãos de café.",
    efeito: "Acorda o corpo e mantém o ritmo lá em cima até o sol nascer."
  },
  {
    nome: "Aperol Spritz do Pôr do Sol",
    ingredientes: "Aperol, prosecco gelado, água com gás e rodela de laranja fresca.",
    modo: "Monte na taça com muito gelo na proporção 3-2-1 e mexa de baixo para cima.",
    efeito: "Descontraído e vibrante, ideal para abrir o apetite no pré-encontro."
  },
  {
    nome: "Fitzgerald de Luxo",
    ingredientes: "Gin London Dry, suco de limão siciliano, xarope de açúcar e gotas de Angostura.",
    modo: "Bata tudo na coqueteleira com gelo e coe sobre um cubo grande em copo baixo.",
    efeito: "Equilibrado, sofisticado e com aroma viciante que combina com conversa ao pé do ouvido."
  },
  {
    nome: "Piña Colada Tropical Quente",
    ingredientes: "Rum branco, leite de coco cremoso, suco de abacaxi fresco e toque de canela.",
    modo: "Bata com gelo até ficar aveludado e sirva em taça alta com fatia de abacaxi.",
    efeito: "Cremoso, envolvente e doce na medida para relaxar e entrar no clima."
  },
  {
    nome: "Mojito de Morango com Hortelã",
    ingredientes: "Rum prata, morangos frescos, folhas de hortelã, suco de limão, açúcar e água com gás.",
    modo: "Macere levemente a hortelã e os morangos, adicione rum, gelo picado e complete com gás.",
    efeito: "Refrescante, perfumado e deixa o beijo ainda mais gostoso."
  },
  {
    nome: "Whisky Sour Aveludado",
    ingredientes: "Bourbon, suco de limão siciliano, xarope de açúcar, clara pasteurizada (ou aquafaba) e Angostura.",
    modo: "Faça dry shake sem gelo, depois bata com gelo e sirva com espuma densa e gotas aromáticas.",
    efeito: "Marcante, macio e cheio de personalidade para noites sem pressa."
  },
  {
    nome: "Gin Tônica de Hibisco e Especiarias",
    ingredientes: "Gin, flor de hibisco, anis-estrelado, pimenta rosa, tônica gelada e limão siciliano.",
    modo: "Infusione o hibisco no gin por 2 minutos, adicione gelo, especiarias e complete com tônica.",
    efeito: "Visual vermelho apaixonante e aroma exótico que chama atenção na hora."
  },
  {
    nome: "Tequila Sunrise da Tentação",
    ingredientes: "Tequila ouro, suco de laranja natural e xarope de grenadine (romã).",
    modo: "Misture tequila e suco com gelo e despeje o grenadine devagar pela borda do copo.",
    efeito: "Colorido, doce e traiçoeiro — solta a timidez rapidinho."
  },
  {
    nome: "Caipiroska de Maracujá com Pimenta Dedo-de-Moça",
    ingredientes: "Vodka, polpa de maracujá, açúcar, meia rodela de pimenta sem semente e gelo.",
    modo: "Bata rápido na coqueteleira para liberar o ardor suave da pimenta e sirva no copo baixo.",
    efeito: "Mistura o azedinho do maracujá com um calorzinho delicioso na garganta."
  },
  {
    nome: "Bellini de Pêssego e Champanhe",
    ingredientes: "Purê de pêssego branco gelado e prosecco ou espumante brut.",
    modo: "Coloque o purê no fundo da taça flute gelada e complete lentamente com o espumante.",
    efeito: "Sensual, leve e com cara de brinde antes da porta do quarto fechar."
  },
  {
    nome: "Dark & Stormy Proibido",
    ingredientes: "Rum escuro envelhecido, cerveja de gengibre (ginger beer) e limão taiti.",
    modo: "Encha o copo alto com gelo, coloque a ginger beer, esprema o limão e finalize com o rum flutuando.",
    efeito: "Intenso, picante e misterioso — feito para noites fora do roteiro."
  }
];

export default {
  name: "drink",
  description: "Sugere receitas de drinks e coquetéis afrodisíacos para encontros e noites a dois",
  commands: ["drink", "coquetel", "afrodisiaco", "receitadrink"],
  usage: `${PREFIX}drink`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply, sendReact }) => {
    await sendReact("🍸");

    const drink = drawFromDeck(remoteJid, "drink", DRINKS);

    return sendReply(
      `🍸 *CARTA DE DRINKS DO CASALZAUM* 🍹🥂\n\n` +
      `🍹 *Coquetel da Vez:* *${drink.nome}*\n\n` +
      `📝 *Ingredientes:*\n${drink.ingredientes}\n\n` +
      `🥄 *Modo de Preparo:*\n${drink.modo}\n\n` +
      `🔥 *Efeito Esperado:*\n_${drink.efeito}_\n\n` +
      `_Dica: Perfeito para surpreender seu par ou fazer na resenha do clube!_ ✨`
    );
  }
};
