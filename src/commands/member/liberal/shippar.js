import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const statusQuimica = [
  {
    min: 0,
    max: 20,
    emoji: "❄️",
    frases: [
      "🧊 Clima de geladeira... Melhor ficarem só na amizade mesmo!",
      "🥶 Mais frio que ar-condicionado no 16! Nem o drink salva essa dupla.",
      "🚫 Zero faísca hoje — melhor dividir a conta e cada um seguir seu rumo.",
      "😂 Só se for parceria de meme no grupo, porque na cama deu tela azul!",
      "🧊 O termômetro congelou! Talvez em outra encarnação role química."
    ]
  },
  {
    min: 21,
    max: 40,
    emoji: "😏",
    frases: [
      "👀 Rola um flerte discreto, mas falta coragem de dar o primeiro passo.",
      "😉 Tem potencial oculto, só falta parar de enrolar e mandar um oi no PV.",
      "🍸 Com um esquenta bem feito e música baixa, essa nota sobe rapidinho.",
      "🫣 Os dois ficam se olhando de canto, mas ninguém puxa conversa ainda.",
      "✨ Química tímida — precisa de um empurrãozinho do grupo pra engrenar!"
    ]
  },
  {
    min: 41,
    max: 60,
    emoji: "🍸",
    frases: [
      "✨ Tem faísca no ar! Com duas doses de drink e uma boa conversa, tudo acontece.",
      "🔥 Já passa do ponto de amizade! Um convite certo e a noite rende.",
      "😏 Clima gostoso de provocação — se cair na mesma festa, dá beijo fácil.",
      "🥂 Match equilibrado: mistura certa de resenha boa e tensão no ar.",
      "👀 Dá pra sentir a curiosidade daqui! Só falta combinar o horário."
    ]
  },
  {
    min: 61,
    max: 80,
    emoji: "🌶️",
    frases: [
      "🔥 Tensão sexual altíssima! O quarto do Casalzaum aprova esse match.",
      "😈 Isso aí não acaba em conversa comportada nem com reza braba!",
      "🌶️ Química pesada! Se trocarem dois áudios de madrugada, já era.",
      "💥 Olhar que despe sem encostar — esse encontro vai dar assunto no grupo.",
      "🔥 Pegada garantida! Só escolher a playlist e trancar a porta."
    ]
  },
  {
    min: 81,
    max: 100,
    emoji: "🔞",
    frases: [
      "💥 EXPLOSÃO DE QUÍMICA! Se vocês dois ficarem sozinhos 5 minutos, a laje pega fogo!",
      "🚨 ALERTA DE INCÊNDIO! Match nível proibido para menores de 18!",
      "🔥 100% compatibilidade de safadeza — já podem marcar o motel ou a collab!",
      "😈 Se o grupo soubesse o que passa na cabeça desses dois, o chat caía!",
      "💥 Química de cinema adulto! Nem precisa de bebida, só de um quarto fechado."
    ]
  }
];

export default {
  name: "shippar",
  description: "Calcula a química sensual entre dois membros do grupo",
  commands: ["ship", "shippar", "quimica", "match", "casal"],
  usage: `${PREFIX}shippar @membro1 @membro2`,

  handle: async ({ args, remoteJid, sendReply, sendReact, userLid }) => {
    await sendReact("💘");

    let p1 = "";
    let p2 = "";
    const mentions = [];

    if (args.length >= 2 && args[0].includes("@") && args[1].includes("@")) {
      p1 = args[0];
      p2 = args[1];
    } else if (args.length >= 1 && args[0].includes("@") && userLid) {
      p1 = `@${userLid.split("@")[0]}`;
      p2 = args[0];
    } else {
      p1 = `@${userLid ? userLid.split("@")[0] : "Você"}`;
      p2 = "alguém misterioso do grupo";
    }

    const pct = Math.floor(Math.random() * 101);
    const faixa = statusQuimica.find(s => pct >= s.min && pct <= s.max) || statusQuimica[statusQuimica.length - 1];
    const desc = drawFromDeck(remoteJid, `shippar-${faixa.min}`, faixa.frases);

    const barra = "█".repeat(Math.round(pct / 10)) + "░".repeat(10 - Math.round(pct / 10));

    const msg = 
`💘 *TERMÔMETRO DA QUÍMICA — CLUB CASALZAUM* 🔞

👥 *Candidatos:* ${p1} & ${p2}
📊 *Nível de Atração:* ${pct}%
[${barra}] ${faixa.emoji}

💬 *Veredito do Takeshi:*
_${desc}_

👉 *Se curtiram, mandem logo um direct ou convidem pro VIP!* 🔥`;

    await sendReply(msg);
  }
};
