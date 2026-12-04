import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const FAIXAS_FIDELIDADE = [
  {
    min: 90,
    medalha: "😇 💎",
    vereditos: [
      "Fiel raiz! Exemplo de lealdade e compromisso, pode confiar de olhos vendados!",
      "Selo ouro de fidelidade — nem se chover tentação no PV cai no golpe!",
      "Coração blindado! Passa até a senha do celular sem suar frio.",
      "Lealdade nível raro: só tem olhos pra quem fechou junto!",
      "Aprovação 10/10 do cartório — pode casar de novo sem medo!"
    ]
  },
  {
    min: 70,
    medalha: "🥰 ✨",
    vereditos: [
      "Muito confiável! Só dá uma olhadinha de canto quando o crush passa, mas o coração é de um só.",
      "Fiel com orgulho — gosta de elogio, mas sabe exatamente onde está seu lugar.",
      "Passa no teste com folga! Olhar não tira pedaço, mas a lealdade segue firme.",
      "Compromisso sólido, só não deixe o celular dando bobeira perto de gente bonita demais.",
      "Nível de confiança lá no alto — dá pra dormir tranquilo!"
    ]
  },
  {
    min: 45,
    medalha: "🧐 ⚖️",
    vereditos: [
      "Neutro! Fiel até a segunda taça de vinho ou até alguém interessante mandar um 'oi sumido(a)'.",
      "Depende do dia, da playlist e de quem está chamando no privado...",
      "Fiel no horário comercial — depois da meia-noite o radar começa a piscar!",
      "Equilíbrio perigoso: tem cara de anjo, mas o histórico diz outra coisa.",
      "Aguenta firme na semana, mas sexta à noite precisa de supervisão!"
    ]
  },
  {
    min: 20,
    medalha: "👀 🔥",
    vereditos: [
      "Alerta amarelo! O perigo anda de mãos dadas com a tentação. Cuidado com o Direct!",
      "O dedo coça pra responder aquele story antigo às 2h da manhã...",
      "Fiel só enquanto não aparece convite bom no fim de semana!",
      "Sinal de fumaça detectado! O modo temporário do WhatsApp trabalha dobrado.",
      "Tem lábia demais pra ficar quieto(a) num canto só!"
    ]
  },
  {
    min: 0,
    medalha: "😈 🚨",
    vereditos: [
      "Golpista profissional! O FBI já tá monitorando as conversas no modo temporário! Corre que é laço!",
      "Código vermelho! Tem mais contatinhos salvos com nome de 'Oficina' do que cliente em loja!",
      "Fidelidade em manutenção — previsão de retorno: nunca!",
      "Se o celular desbloquear sozinho no grupo, cai até o servidor do WhatsApp!",
      "Nível perigo máximo: promete o mundo e some na segunda-feira!"
    ]
  }
];

export default {
  name: "topfiel",
  description: "Mede o nível de fidelidade seu ou de alguém marcado no grupo",
  commands: ["topfiel", "fiel", "fidelidade", "golpista"],
  usage: `${PREFIX}topfiel [@menção opcional]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, remoteJid, sendReply, sendReact, isReply, replyJid, mentions, pushName }) => {
    await sendReact("🔍");

    let alvoNome = pushName || "Você";
    const mencoes = [];
    if (mentions && mentions.length > 0) {
      alvoNome = `@${mentions[0].split("@")[0]}`;
      mencoes.push(mentions[0]);
    } else if (isReply && replyJid) {
      alvoNome = `@${replyJid.split("@")[0]}`;
      mencoes.push(replyJid);
    }

    const porcentagem = Math.floor(Math.random() * 101);
    const faixa = FAIXAS_FIDELIDADE.find((f) => porcentagem >= f.min) || FAIXAS_FIDELIDADE[FAIXAS_FIDELIDADE.length - 1];
    const veredicto = drawFromDeck(remoteJid, `topfiel-${faixa.min}`, faixa.vereditos);

    return sendReply(
      `📊 *TERMÔMETRO DA FIDELIDADE* ${faixa.medalha}\n\n` +
      `👤 *Avaliado:* ${alvoNome}\n` +
      `📈 *Nível de Fidelidade:* *${porcentagem}%*\n\n` +
      `📝 *Diagnóstico:*\n_${veredicto}_`,
      mencoes
    );
  }
};
