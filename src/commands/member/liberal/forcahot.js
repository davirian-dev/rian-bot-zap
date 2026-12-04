import { PREFIX } from "../../../config.js";
import { drawFromDeck } from "../../../utils/gameDeck.js";

const BANCO_FORCA_HOT = [
  // Práticas & Meio Liberal
  { palavra: "MENAGE", dica: "Aventura a três pessoas com prazer compartilhado" },
  { palavra: "SWING", dica: "A prática clássica de troca consensual entre casais" },
  { palavra: "HOTWIFE", dica: "Esposa autorizada pelo marido a viver aventuras e fantasias" },
  { palavra: "CUCKOLD", dica: "Fetiche de ver ou saber da parceira com outro homem" },
  { palavra: "VOYEUR", dica: "Quem sente tesão e prazer em apenas observar e assistir" },
  { palavra: "EXIBICIONISMO", dica: "Prazer em ser visto ou filmado na intimidade" },
  { palavra: "TANTRA", dica: "Massagem corporal profunda focada na energia e no orgasmo" },
  { palavra: "FETICHE", dica: "Desejo ou fixação específica que desperta muito tesão" },
  { palavra: "SEDUCAO", dica: "O jogo do charme, olhar e conquista no meio liberal" },
  { palavra: "FANTASIA", dica: "Cenário dos sonhos que esquenta a mente na hora H" },
  { palavra: "AFINIDADE", dica: "Conexão de energia que deve acontecer antes de qualquer encontro" },
  { palavra: "CUMPLICIDADE", dica: "A base fundamental de qualquer casal liberal de respeito" },
  { palavra: "MOTEL", dica: "O local clássico de refúgio com hidro e privacidade" },
  { palavra: "GANGBANG", dica: "Fantasia em grupo com foco em realizar os desejos de uma pessoa" },
  { palavra: "CONSENSO", dica: "A regra número um que torna qualquer prática liberal saudável" },
  { palavra: "SHIBARI", dica: "Arte japonesa de amarrações sensuais com cordas" },
  { palavra: "LINGERIE", dica: "Peça de renda ou cetim que já começa o clima antes do toque" },
  { palavra: "PRELIMINAR", dica: "A parte que prepara o corpo e multiplica o prazer" },
  { palavra: "SIGILO", dica: "Palavra de ordem para proteger a privacidade de todos no clube" },
  { palavra: "ROLEPLAY", dica: "Interpretar personagens diferentes para apimentar a noite" },
  { palavra: "DOMINACAO", dica: "Assumir o controle total da cena com consentimento" },
  { palavra: "SUBMISSAO", dica: "Entregar o controle e se render às ordens na cama" },
  { palavra: "ALGEMAS", dica: "Acessório clássico para restringir os pulsos no BDSM leve" },
  { palavra: "VENDAGEM", dica: "Tampar os olhos para aguçar todos os outros sentidos" },
  { palavra: "SPANKING", dica: "Tapas consensuais que misturam ardência e tesão" },
  { palavra: "DARKROOM", dica: "Ambiente escuro em casas liberais para encontros misteriosos" },
  { palavra: "SINGLE", dica: "Solteiro ou solteira que frequenta festas e casas liberais" },
  { palavra: "NURU", dica: "Massagem corpo a corpo feita com gel super deslizante" },
  { palavra: "ORGASTICO", dica: "Aquilo que leva o corpo ao ápice do prazer" },
  { palavra: "TESAO", dica: "A chama que move qualquer conversa depois da meia-noite" },
  { palavra: "COLLAB", dica: "Parceria de gravação entre criadores de conteúdo adulto" },
  { palavra: "QUIMICA", dica: "Aquela faísca imediata quando dois corpos se encaixam" }
];

export default {
  name: "forcahot",
  description: "Jogo da Forca +18 temático com palavras do universo swing e meio liberal",
  commands: ["forcahot", "forcaliberal", "hotforca"],
  usage: `${PREFIX}forcahot [letra/palavra]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, sendReply, sendReact, remoteJid, pushName }) => {
    // Redireciona com aviso ou roda diretamente
    const sub = args[0];
    if (!sub) {
      const item = drawFromDeck(remoteJid, "forcahot", BANCO_FORCA_HOT);
      await sendReact("🔞");
      return sendReply(
        `🔞 *DESAFIO DA FORCA HOT (+18)* 😈\n\n` +
        `💡 *Dica Liberal:* ${item.dica}\n` +
        `🔤 *Tamanho da Palavra:* ${item.palavra.length} letras\n\n` +
        `👉 Para jogar a forca completa com o boneco e chutes dinâmicos, use:\n` +
        `*${PREFIX}forca* no grupo!`
      );
    }
  }
};
