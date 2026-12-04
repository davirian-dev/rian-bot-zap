import { PREFIX } from "../../../config.js";
import { drawFromDeck, pickVariant } from "../../../utils/gameDeck.js";

const ITENS_FETICHE = [
  { item: "Troca de Casais Completa (Full Swap)", cat: "Swing & Casais", nivel: "🔥🔥🔥🔥🔥" },
  { item: "Troca Suave / Apenas Carícias (Soft Swap)", cat: "Swing & Casais", nivel: "🔥🔥🔥" },
  { item: "Ménage Feminino (Ele + 2 Mulheres)", cat: "Ménage", nivel: "🔥🔥🔥🔥" },
  { item: "Ménage Masculino (Ela + 2 Homens)", cat: "Ménage", nivel: "🔥🔥🔥🔥" },
  { item: "Cuckold / Hotwife (Ver parceiro(a) com outra pessoa)", cat: "Exibicionismo & Fantasia", nivel: "🔥🔥🔥🔥🔥" },
  { item: "Voyeurismo (Assistir outro casal na intimidade)", cat: "Observação", nivel: "🔥🔥🔥" },
  { item: "Exibicionismo (Ser assistido por alguém de fora)", cat: "Observação", nivel: "🔥🔥🔥🔥" },
  { item: "BDSM Leve (Vendas nos olhos, algemas e amarras suaves)", cat: "Fetiche & Dominação", nivel: "🔥🔥🔥" },
  { item: "Roleplay (Interpretar personagens na cama)", cat: "Criatividade", nivel: "🔥🔥" },
  { item: "Massagem Tântrica Nuru (Corpo a corpo com óleo deslizante)", cat: "Sensorial", nivel: "🔥🔥🔥🔥" },
  { item: "Lugar Público / Proibido (Carro, praia ou varanda)", cat: "Adrenalina", nivel: "🔥🔥🔥🔥" },
  { item: "Gangbang (Fantasia de grupo com uma pessoa no centro)", cat: "Hardcore Liberal", nivel: "🔥🔥🔥🔥🔥" },
  { item: "Shibari (Amarrações estéticas e sensuais com cordas)", cat: "BDSM & Arte", nivel: "🔥🔥🔥🔥" },
  { item: "Sensory Play (Alternar gelo, cera morna, penas e vendagem)", cat: "Sensorial", nivel: "🔥🔥🔥" },
  { item: "Dirty Talk Intenso (Narração e provocações explícitas no ouvido)", cat: "Auditivo", nivel: "🔥🔥🔥" },
  { item: "Spanking (Tapas consensuais na intensidade certa)", cat: "Dominação & Submissão", nivel: "🔥🔥🔥" },
  { item: "Controle Remoto em Público (Brinquedo controlado pelo parceiro no restaurante/bar)", cat: "Adrenalina", nivel: "🔥🔥🔥🔥" },
  { item: "Cuckquean (Esposa/namorada sente prazer vendo o parceiro com outra)", cat: "Meio Liberal", nivel: "🔥🔥🔥🔥🔥" },
  { item: "Gravação Caseira / Câmera no Espelho (Assistir depois juntos)", cat: "Exibicionismo & Visual", nivel: "🔥🔥🔥" },
  { item: "Troca de Papéis / Switch (Inverter quem domina e quem obedece)", cat: "Dominação & Submissão", nivel: "🔥🔥🔥" },
  { item: "Edging / Orgasm Control (Segurar o clímax até o limite máximo)", cat: "Resistência & Prazer", nivel: "🔥🔥🔥🔥" },
  { item: "Podolatria / Adoração aos Pés", cat: "Fetiche Específico", nivel: "🔥🔥" },
  { item: "Lingerie, Couro & Látex (Fetiche visual e de texturas)", cat: "Estética & Visual", nivel: "🔥🔥" },
  { item: "Festa Privê Temática com Dress Code Ousado", cat: "Comunidade Liberal", nivel: "🔥🔥🔥🔥" },
  { item: "Dark Room (Quarto escuro com toques anônimos e consensuais)", cat: "Adrenalina & Mistério", nivel: "🔥🔥🔥🔥🔥" },
  { item: "Same Room Swap (Dois casais no mesmo quarto sem necessariamente trocar)", cat: "Swing & Casais", nivel: "🔥🔥🔥" },
  { item: "Chuveiro / Hidro com Vapor e Espelho Embaçado", cat: "Sensorial", nivel: "🔥🔥" },
  { item: "Bissexualidade Explorada em Casal (Química livre sem rótulos)", cat: "Liberdade & Prazer", nivel: "🔥🔥🔥🔥" }
];

const CABECALHOS_RADAR = [
  "🔮 *RADAR DE FETICHES & FANTASIAS* 🔞",
  "🎡 *ROLETA LIBERAL DE FETICHES* 🔥",
  "😈 *SORTEIO DE FANTASIAS — CLUB CASALZAUM* 🔮"
];

const FECHAMENTOS_RADAR = [
  "_Você ou seu casal já realizaram, pretendem realizar ou têm curiosidade nessa fantasia?_ 🥂✨",
  "_E aí grupo: já riscaram da lista ou ainda está nos planos?_ 👀🔥",
  "_Reajam com 🔥 se topariam ou 😅 se passariam dessa vez!_"
];

export default {
  name: "roleta-fetiches",
  description: "Gira o radar de fetiches liberais e revela uma fantasia para debate",
  commands: ["roleta-fetiches", "sorteiofetiche", "fetichehot", "radarhot"],
  usage: `${PREFIX}roleta-fetiches`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, sendReply, sendReact, pushName }) => {
    await sendReact("🔮");

    const f = drawFromDeck(remoteJid, "roleta-fetiches", ITENS_FETICHE);

    return sendReply(
      `${pickVariant(CABECALHOS_RADAR)}\n` +
      `_Club Casalzaum • Meio Liberal_\n\n` +
      `🎯 *Categoria:* ${f.cat}\n` +
      `🔥 *Intensidade:* ${f.nivel}\n` +
      `💎 *Fetiche Sorteado:*\n👉 *"${f.item}"*\n\n` +
      `💬 *Para o grupo debater:*\n` +
      `${pickVariant(FECHAMENTOS_RADAR)}`
    );
  }
};
