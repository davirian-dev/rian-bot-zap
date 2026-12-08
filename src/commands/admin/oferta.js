import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIX } from "../../config.js";
import { isShopeeAffiliateConfigured, sendShopeeOffersToGroup } from "../../services/shopeeAffiliate.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OFFERS_FILE = path.resolve(__dirname, "../../../database/ofertas-semana.json");
const OFFERS_PER_DROP = 3;

function loadStore() {
  try {
    if (fs.existsSync(OFFERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(OFFERS_FILE, "utf-8"));
      if (Array.isArray(parsed)) {
        return { offers: parsed, cursor: 0 };
      }
      return {
        offers: Array.isArray(parsed.offers) ? parsed.offers : [],
        cursor: Number(parsed.cursor) || 0,
      };
    }
  } catch (_) {}
  return { offers: [], cursor: 0 };
}

function saveStore(store) {
  fs.mkdirSync(path.dirname(OFFERS_FILE), { recursive: true });
  fs.writeFileSync(OFFERS_FILE, JSON.stringify(store, null, 2));
}

export function loadWeeklyOffers() {
  return loadStore().offers;
}

function formatOfferEntry(o, idx) {
  if (o.title && o.url) {
    const pricePart = o.price ? ` — *${o.price}*` : "";
    return `${idx + 1}. 🔥 *${o.title}*${pricePart}\n👉 ${o.url}`;
  }
  return `${idx + 1}. ${o.text || ""}`;
}

export function formatWeeklyOffersMessage({ advanceCursor = false } = {}) {
  const store = loadStore();
  const offers = store.offers;

  if (offers.length > 0) {
    let selected = offers;
    if (offers.length > OFFERS_PER_DROP) {
      selected = [];
      for (let i = 0; i < OFFERS_PER_DROP; i++) {
        selected.push(offers[(store.cursor + i) % offers.length]);
      }
      if (advanceCursor) {
        store.cursor = (store.cursor + OFFERS_PER_DROP) % offers.length;
        saveStore(store);
      }
    }

    const linhas = selected.map((o, i) => formatOfferEntry(o, i)).join("\n\n");
    return (
      `🏷️ *DROP DE OFERTAS & ACHADINHOS — CLUB CASALZAUM* 🔥\n\n` +
      `${linhas}\n\n` +
      `💎 _Telegram VIP +18 (prévias e packs): https://t.me/casalzaumofc_bot_\n` +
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
  description: "Gerencia e dispara ofertas/achadinhos com link de afiliado no grupo Promoções & Ofertas",
  commands: ["oferta", "ofertas", "cupom"],
  usage: `${PREFIX}oferta <auto [tema] | add Título | Preço | Link | ver | del N | limpar | enviar>`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, fullArgs, remoteJid, socket, sendReply, sendText }) => {
    const sub = (args[0] || "ver").toLowerCase();
    const rest = (fullArgs || "").replace(/^\S+\s*/, "").trim();

    if (sub === "auto" || sub === "shopee") {
      if (!isShopeeAffiliateConfigured()) {
        return sendReply(
          "⚠️ *Shopee Afiliados ainda não configurado no `.env`!*\n\n" +
            "Pegue seu `App ID` e `Secret` em `affiliate.shopee.com.br` → *API Aberta* e adicione no `.env` da VPS:\n" +
            "• `SHOPEE_AFFILIATE_APP_ID=...`\n" +
            "• `SHOPEE_AFFILIATE_SECRET=...`",
        );
      }
      await sendReply(`🔎 Buscando 3 achadinhos na Shopee${rest ? ` ("${rest}")` : ""}...`);
      try {
        const { sent, keyword } = await sendShopeeOffersToGroup(socket, remoteJid, { count: 3, keyword: rest });
        if (!sent) {
          return sendReply(`⚠️ Nenhuma oferta nova encontrada para "${keyword}". Tente outro termo.`);
        }
        return;
      } catch (err) {
        return sendReply(`❌ Erro ao consultar Shopee Afiliados: ${err.message}`);
      }
    }

    if (sub === "add" || sub === "adicionar") {
      if (!rest) {
        return sendReply(
          `⚠️ Use:\n*${PREFIX}oferta add Nome do Produto | R$ 49,90 | https://seu-link-afiliado*\n` +
            `_(ou apenas ${PREFIX}oferta add texto + link)_`,
        );
      }
      const store = loadStore();
      const parts = rest.split("|").map((p) => p.trim()).filter(Boolean);
      let entry;
      if (parts.length >= 3) {
        entry = { title: parts[0], price: parts[1], url: parts.slice(2).join(" | "), createdAt: new Date().toISOString() };
      } else if (parts.length === 2 && /^https?:\/\//i.test(parts[1])) {
        entry = { title: parts[0], price: "", url: parts[1], createdAt: new Date().toISOString() };
      } else {
        entry = { text: rest, createdAt: new Date().toISOString() };
      }
      store.offers.push(entry);
      saveStore(store);
      return sendReply(
        `✅ Oferta #${store.offers.length} salva no catálogo rotativo (Sáb 14h)!\n\n${formatOfferEntry(entry, store.offers.length - 1)}`,
      );
    }

    if (sub === "del" || sub === "remover" || sub === "rm") {
      const idx = Number(args[1]) - 1;
      const store = loadStore();
      if (!Number.isInteger(idx) || idx < 0 || idx >= store.offers.length) {
        return sendReply(`⚠️ Informe um número válido de 1 a ${store.offers.length}.`);
      }
      const [removed] = store.offers.splice(idx, 1);
      if (store.cursor >= store.offers.length) store.cursor = 0;
      saveStore(store);
      return sendReply(`🗑️ Oferta removida: *${removed.title || removed.text}*`);
    }

    if (sub === "limpar" || sub === "clear") {
      saveStore({ offers: [], cursor: 0 });
      return sendReply("🧹 Catálogo de ofertas limpo.");
    }

    if (sub === "enviar" || sub === "disparar") {
      return sendText(formatWeeklyOffersMessage({ advanceCursor: true }));
    }

    const offers = loadWeeklyOffers();
    if (offers.length === 0) {
      return sendReply(
        `🏷️ Nenhuma oferta com afiliado cadastrada ainda.\n\n` +
          `• *${PREFIX}oferta add Produto | Preço | https://link-afiliado*\n` +
          `• *${PREFIX}oferta enviar* — disparar 3 ofertas agora\n` +
          `• *${PREFIX}oferta del N* / *limpar*`,
      );
    }

    const list = offers.map((o, i) => formatOfferEntry(o, i)).join("\n\n");
    return sendReply(
      `🏷️ *CATÁLOGO DE OFERTAS (${offers.length})* _(dispara ${OFFERS_PER_DROP} por semana em rodízio)_:\n\n${list}\n\n` +
        `Use *${PREFIX}oferta enviar* para disparar agora ou *${PREFIX}oferta del N* para remover.`,
    );
  },
};
