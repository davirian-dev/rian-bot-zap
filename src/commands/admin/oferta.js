import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIX } from "../../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OFFERS_FILE = path.resolve(__dirname, "../../../database/ofertas-semana.json");

export function loadWeeklyOffers() {
  try {
    if (fs.existsSync(OFFERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(OFFERS_FILE, "utf-8"));
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch (_) {}
  return [];
}

function saveWeeklyOffers(offers) {
  fs.mkdirSync(path.dirname(OFFERS_FILE), { recursive: true });
  fs.writeFileSync(OFFERS_FILE, JSON.stringify(offers, null, 2));
}

export function formatWeeklyOffersMessage() {
  const offers = loadWeeklyOffers();

  if (offers.length > 0) {
    const linhas = offers.map((o, i) => `${i + 1}. ${o.text}`).join("\n\n");
    return (
      `🏷️ *DROP DE OFERTAS & CUPONS — CLUB CASALZAUM* 🔥\n\n` +
      `${linhas}\n\n` +
      `💎 _Quer acesso VIP, packs promocionais e prévias sem censura? https://t.me/casalzaumofc_bot_\n` +
      `🎟️ _Parceiros ou criadoras com cupom pra divulgar? Chamem a administração!_`
    );
  }

  return (
    `🏷️ *DROP DE BENEFÍCIOS DO FDS — CLUB CASALZAUM* 🔥\n\n` +
    `✨ *Destaques ativos para membros do Club:*\n` +
    `• 💎 *Telegram VIP +18:* prévias, vídeos completos e packs das criadoras → https://t.me/casalzaumofc_bot\n` +
    `• 🎲 *KamaClub App:* jogos e desafios para casais → https://kamaclub-casalzaum.vercel.app\n` +
    `• 🌐 *Hub da Comunidade:* Jornal Diário, Contos e Criadoras → https://clubcasalzaum.vercel.app/comunidade/\n\n` +
    `🎟️ _Tem cupom de motel, sex shop, lingerie ou promo de criadora? Envie pra ADM pra entrar no próximo Drop!_`
  );
}

export default {
  name: "oferta",
  description: "Gerencia e dispara as ofertas/cupons semanais do grupo Promoções & Ofertas",
  commands: ["oferta", "ofertas", "cupom"],
  usage: `${PREFIX}oferta <add texto | ver | limpar | enviar>`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, fullArgs, sendReply, sendText }) => {
    const sub = (args[0] || "ver").toLowerCase();
    const rest = (fullArgs || "").replace(/^\S+\s*/, "").trim();

    if (sub === "add" || sub === "adicionar") {
      if (!rest) {
        return sendReply(`⚠️ Use: *${PREFIX}oferta add <título + cupom/link>*`);
      }
      const offers = loadWeeklyOffers();
      offers.push({ text: rest, createdAt: new Date().toISOString() });
      saveWeeklyOffers(offers);
      return sendReply(`✅ Oferta #${offers.length} adicionada ao Drop de Sábado (14h)!\n\n_${rest}_`);
    }

    if (sub === "limpar" || sub === "clear") {
      saveWeeklyOffers([]);
      return sendReply("🧹 Lista de ofertas da semana limpa.");
    }

    if (sub === "enviar" || sub === "disparar") {
      return sendText(formatWeeklyOffersMessage());
    }

    const offers = loadWeeklyOffers();
    if (offers.length === 0) {
      return sendReply(
        `🏷️ Nenhuma oferta customizada cadastrada (no Sábado 14h vai o Drop padrão do Club).\n\n` +
          `• *${PREFIX}oferta add <texto>* — adicionar oferta/cupom\n` +
          `• *${PREFIX}oferta enviar* — disparar agora neste grupo\n` +
          `• *${PREFIX}oferta limpar* — zerar lista`,
      );
    }

    const list = offers.map((o, i) => `${i + 1}. ${o.text}`).join("\n");
    return sendReply(
      `🏷️ *OFERTAS CADASTRADAS (${offers.length}):*\n\n${list}\n\n` +
        `Use *${PREFIX}oferta enviar* para disparar agora ou *${PREFIX}oferta limpar* para zerar.`,
    );
  },
};
