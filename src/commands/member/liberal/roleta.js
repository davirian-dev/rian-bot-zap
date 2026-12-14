import { PREFIX } from "../../../config.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";

const TEMAS_CONTEUDO = [
  {
    tema: "POV (Ponto de Vista) — Encontro Secreto no Motel",
    nicho: "Solo ou Casal",
    ideia: "Grave em 1ª pessoa chegando no quarto, luz baixa, sussurros no ouvido e clima de sigilo."
  },
  {
    tema: "Fetiche de Venda nos Olhos (Sensory Play)",
    nicho: "Casal / BDSM Leve",
    ideia: "Um(a) vendado(a) adivinhando toques, gelo, óleo quente ou beijos — ótimo pra prévia censurada no X/WhatsApp."
  },
  {
    tema: "Troca de Papéis (Dominação & Submissão)",
    nicho: "Casal / LGBTQIA+",
    ideia: "Quem costuma ser submisso(a) assume 100% o controle da cena com ordens diretas e coleira/algema."
  },
  {
    tema: "Bastidores Sem Filtro (Making Of + Erros de Gravação)",
    nicho: "Criadores +18",
    ideia: "Mostre a preparação, escolha da lingerie/look e os bastidores reais antes de apertar o REC — gera muita conexão!"
  },
  {
    tema: "Banho Quente / Chuveiro com Vapor",
    nicho: "Solo ou Casal",
    ideia: "Água quente, espuma, vidro embaçado e silhueta sensual — rende prévias perfeitas que não tomam ban."
  },
  {
    tema: "Massagem Tântrica com Óleo Corporal",
    nicho: "Casal / Collab",
    ideia: "Começa relaxante com óleo brilhando na pele e evolui lentamente para preliminares pesadas."
  },
  {
    tema: "Lingerie / Fantasia Temática (Couro, Renda ou Uniforme)",
    nicho: "Fetiche / Visual",
    ideia: "Faça uma enquete no grupo/VIP deixando os fãs escolherem a cor ou fantasia da próxima gravação."
  },
  {
    tema: "ASMR +18 / Áudio Erótico no Ouvido",
    nicho: "Áudio / Solo",
    ideia: "Apenas respiração, gemidos baixinhos e narração de uma fantasia — ideal para vender como mimo avulso."
  },
  {
    tema: "Voyeurismo & Exibicionismo Seguro (Varanda / Espelho)",
    nicho: "Liberal / Casal",
    ideia: "Gravação em frente ao espelho grande ou na varanda à noite com iluminação neon."
  },
  {
    tema: "Brinquedos Eróticos & Controle Remoto",
    nicho: "Solo ou Casal",
    ideia: "Testar um brinquedo novo ao vivo ou deixar o(a) parceiro(a) controlar a intensidade enquanto conversa."
  },
  {
    tema: "Podolatria / Fetiche por Pés & Mãos",
    nicho: "Fetiche Específico (Alto Ticket)",
    ideia: "Close bem iluminado com óleo ou salto alto — nicho extremamente fiel e disposto a pagar por personalizados."
  },
  {
    tema: "Collab / Ménage & Química Real",
    nicho: "Networking / Criadores",
    ideia: "Comece com um bate-papo descontraído (tipo entrevista picante) antes da cena principal para aumentar a retenção."
  },
  {
    tema: "Noite do Cuckold / Hotwife (Fetiche Consensual)",
    nicho: "Meio Liberal",
    ideia: "Storytelling provocante com provocações faladas para a câmera e jogo de ciúme consensual."
  },
  {
    tema: "Desafio da Roleta de Posições",
    nicho: "Casal / Interativo",
    ideia: "Sorteie 3 posições diferentes durante a gravação e cumpra cada uma por alguns minutos."
  },
  {
    tema: "Acordando no Clima (Morning Sex / Luz Natural)",
    nicho: "Caseiro / Realista",
    ideia: "Estética 100% caseira, luz da manhã entrando pela janela, sem produção exagerada — um dos formatos que mais converte!"
  },
  {
    tema: "Dirty Talk Pesado em Português",
    nicho: "Fetiche Auditivo",
    ideia: "Foco total no áudio limpo com provocações, ordens e elogios explícitos durante o ato."
  },
  {
    tema: "Fetiche por Uniformes / Profissões",
    nicho: "Roleplay",
    ideia: "Roteiro rápido de 1 minuto introduzindo o personagem antes de partir para a cena."
  },
  {
    tema: "Sexo no Carro / Garagem Privada",
    nicho: "Adrenalina / Caseiro",
    ideia: "Clima de 'quase fomos pegos', câmera fixa no painel e muita pegada no banco de trás."
  }
];

const PRENDAS = [
  "Mandar um elogio sincero e provocativo para alguém do grupo.",
  "Mandar um áudio de 5 segundos contando uma fantasia ou falando uma frase sedutora.",
  "Postar uma prévia censurada (ou foto 1x dentro das regras) no grupo agora!",
  "Contar qual a sua posição favorita na cama e por quê.",
  "Fazer uma pergunta íntima para qualquer membro do grupo responder.",
  "Escolher 1 fetiche que você ainda quer riscar da sua lista este ano.",
  "Propor uma ideia de collab para algum criador(a) ou casal do grupo!",
  "Confessar qual é o seu maior ponto fraco quando o clima esquenta.",
  "Marcar alguém do grupo para girar a roleta logo depois de você!",
  "Mandar 3 emojis que resumem exatamente como foi sua última noite quente.",
  "Revelar qual parte do corpo você mais gosta que toquem nas preliminares.",
  "Dar uma nota de 0 a 10 para o seu nível de safadeza hoje e justificar.",
  "Contar o lugar mais inusitado onde já ficou ou tem vontade de ficar com alguém.",
  "Escolher duas pessoas do grupo para responderem um !eununca agora.",
  "Mandar um áudio sussurrando 'boa noite' no modo mais sedutor que conseguir.",
  "Revelar qual música não pode faltar na sua playlist de quarto.",
  "Confessar se prefere dominar, obedecer ou revezar — e explicar por quê.",
  "Contar qual foi a melhor química que você já sentiu com alguém.",
  "Descrever em uma frase o encontro perfeito de sexta à noite.",
  "Escolher entre luz acesa, meia-luz ou escuro total e defender sua escolha.",
  "Revelar qual peça de roupa ou lingerie te deixa imediatamente no clima.",
  "Mandar uma cantada pesada (mas bem-humorada) direcionada a alguém do chat.",
  "Contar uma coisa que te faz perder o tesão na hora — sem filtro!",
  "Puxar uma votação rápida no grupo usando !faria ou !voceprefere."
];

const CABECALHOS = [
  "🎰 *ROLETA DE TEMAS, FETICHES & CONTEÚDO* 🔥",
  "🎡 *ROLETA CRIATIVA +18 — CLUB CASALZAUM* 🎬",
  "😈 *GIRO DA INSPIRAÇÃO & PUTARIA!* 🎰"
];

export default {
  name: "roleta",
  description:
    "Sorteia um tema, fetiche ou ideia de conteúdo +18 (ou use !roleta prenda para prenda no chat)",
  commands: ["roletahot", "girar", "sorteiohot"],
  usage: `${PREFIX}roleta [tema | prenda]`,

  handle: async ({ args, remoteJid, sendReply, sendReact, userLid }) => {
    await sendReact("🎰");

    const userNum = userLid ? userLid.split("@")[0] : "membro";
    const mode = (args[0] || "").toLowerCase().trim();

    if (mode === "prenda" || mode === "desafio") {
      const prenda = drawFromDeck(remoteJid, "roleta-prenda", PRENDAS);
      return await sendReply(
        `🎰 *ROLETA DE PRENDAS GIROU!* 😈\n\n` +
        `Parou em você, @${userNum}!\n\n` +
        `🎯 *Sua prenda:*\n👉 _"${prenda}"_\n\n` +
        `_Use *${PREFIX}roleta* para sortear temas/ideias de conteúdo!_`,
        userLid ? [userLid] : []
      );
    }

    const sorteado = drawFromDeck(remoteJid, "roleta-tema", TEMAS_CONTEUDO);

    const msg =
      `${pickVariant(CABECALHOS)}\n\n` +
      `👤 *Sorteado para:* @${userNum}\n\n` +
      `🔥 *Tema / Fetiche:* ${sorteado.tema}\n` +
      `🎯 *Nicho:* ${sorteado.nicho}\n` +
      `🎬 *Ideia para chat ou gravação:*\n_"${sorteado.ideia}"_\n\n` +
      `💬 _E aí grupo: vocês curtem esse tema ou gravariam?_\n` +
      `_Dica: use *${PREFIX}roleta prenda* para girar prendas no chat!_`;

    await sendReply(msg, userLid ? [userLid] : []);
  }
};
