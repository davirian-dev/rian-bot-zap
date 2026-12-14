import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIX } from "../../config.js";
import { infoLog, warningLog } from "../../utils/logger.js";
import { isShopeeAffiliateConfigured, sendShopeeOffersToGroup } from "../../services/shopeeAffiliate.js";
import {
  buscarProdutosML,
  isMercadoLivreUrl,
  resolverProdutoMercadoLivre,
} from "../../services/mercadoLivreAffiliate.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OFFERS_FILE = path.resolve(__dirname, "../../../database/ofertas-semana.json");
const OFFERS_PER_DROP = 2;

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
    const offPart = Number(o.discount) >= 5 ? ` *(${o.discount}% OFF)*` : "";
    return `${idx + 1}. 🔥 *${o.title}*${pricePart}${offPart}\n👉 ${o.url}`;
  }
  return `${idx + 1}. ${o.text || ""}`;
}

function formatSingleOfferCaption(o, idx) {
  const title = o.title || o.text || "Achadinho do Club";
  const priceLine = o.price
    ? `💰 *${o.price}*${Number(o.discount) >= 5 ? ` *(${o.discount}% OFF)*` : ""}\n`
    : "";
  const storeTag = o.source === "mercadolivre" ? "📦 _Entrega rápida e discreta no Mercado Livre_\n" : "";
  const linkLine = o.url ? `\n👉 *Ver oferta oficial:*\n${o.url}` : "";

  return (
    `🏷️ *ACHADINHO #${idx + 1} — CLUB CASALZAUM* 🔥\n\n` +
    `*${title}*\n` +
    `${priceLine}${storeTag}${linkLine}`
  );
}

function pickOffersForDrop({ advanceCursor = false } = {}) {
  const store = loadStore();
  const offers = store.offers;
  if (offers.length === 0) return [];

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
  return selected;
}

export function formatWeeklyOffersMessage({ advanceCursor = false } = {}) {
  const selected = pickOffersForDrop({ advanceCursor });

  if (selected.length > 0) {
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

export async function sendOffersDropToGroup(socket, groupJid, { advanceCursor = true } = {}) {
  const selected = pickOffersForDrop({ advanceCursor });
  if (selected.length === 0) {
    await socket.sendMessage(groupJid, { text: formatWeeklyOffersMessage({ advanceCursor: false }) });
    return { sent: 1, mode: "default" };
  }

  const hasPhotos = selected.some((o) => o.imageUrl && /^https?:\/\//i.test(o.imageUrl));
  if (!hasPhotos) {
    const linhas = selected.map((o, i) => formatOfferEntry(o, i)).join("\n\n");
    await socket.sendMessage(groupJid, {
      text:
        `🏷️ *DROP DE OFERTAS & ACHADINHOS — CLUB CASALZAUM* 🔥\n\n` +
        `${linhas}\n\n` +
        `💎 _Telegram VIP +18 (prévias e packs): https://t.me/casalzaumofc_bot_`,
    });
    return { sent: selected.length, mode: "text" };
  }

  for (let i = 0; i < selected.length; i++) {
    const item = selected[i];
    const caption = formatSingleOfferCaption(item, i);
    if (i > 0) await new Promise((r) => setTimeout(r, 2500));

    try {
      if (item.imageUrl && /^https?:\/\//i.test(item.imageUrl)) {
        await socket.sendMessage(groupJid, {
          image: { url: item.imageUrl },
          caption,
        });
      } else {
        await socket.sendMessage(groupJid, { text: caption });
      }
    } catch (imgErr) {
      warningLog(`[Ofertas] Fallback texto para "${item.title || item.url}": ${imgErr.message}`);
      await socket.sendMessage(groupJid, { text: caption });
    }
  }

  infoLog(`[Ofertas] Drop com ${selected.length} achadinho(s) enviado para ${groupJid}.`);
  return { sent: selected.length, mode: "photo" };
}

export default {
  name: "oferta",
  description: "Gerencia e dispara ofertas/achadinhos com link de afiliado (Mercado Livre / Shopee) no grupo Promoções & Ofertas",
  commands: ["oferta", "ofertas", "cupom"],
  usage: `${PREFIX}oferta <add Link-ML | addlote | buscar termo | ver | del N | limpar | enviar | auto>`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, fullArgs, remoteJid, socket, sendReply }) => {
    const sub = (args[0] || "ver").toLowerCase();
    const rest = (fullArgs || "").replace(/^\S+\s*/, "").trim();

    if (sub === "buscar" || sub === "ml") {
      if (!rest) {
        return sendReply(`⚠️ Use: *${PREFIX}oferta buscar <termo>* (ex.: \`${PREFIX}oferta buscar oleo massagem\`)`);
      }
      await sendReply(`🔎 Buscando top 5 no Mercado Livre para *"${rest}"*...`);
      try {
        const items = await buscarProdutosML(rest, 5);
        if (!items.length) {
          return sendReply(`⚠️ Nenhum produto encontrado no Mercado Livre para "${rest}".`);
        }
        const linhas = items
          .map(
            (it, i) =>
              `${i + 1}. *${it.title}* — *${it.price}*${it.discount >= 5 ? ` (${it.discount}% OFF)` : ""}\n🔗 ${it.permalink}`,
          )
          .join("\n\n");
        return sendReply(
          `🛒 *TOP 5 MERCADO LIVRE — "${rest}"*\n\n${linhas}\n\n` +
            `💡 _Gere seu link de afiliado no painel do ML e cole aqui com:_\n*${PREFIX}oferta add <seu-link-sec>*`,
        );
      } catch (err) {
        return sendReply(`❌ Não foi possível buscar no Mercado Livre agora: ${err.message}`);
      }
    }

    if (sub === "status") {
      const store = loadStore();
      return sendReply(
        `🏷️ *AFILIADOS — STATUS (admin)*\n\n` +
          `• Mercado Livre: catálogo manual com *${store.offers.length}* oferta(s) — link de comissão gerado no painel do ML e cadastrado com *${PREFIX}oferta add <link-sec>*\n` +
          `• Shopee: ${isShopeeAffiliateConfigured() ? "✅ credenciais configuradas — *!oferta auto <termo>* busca e posta" : "⚠️ sem SHOPEE_AFFILIATE_APP_ID/SECRET no .env (pegar no painel Shopee Afiliados > Open API)"}\n` +
          `• Membro vê o catálogo em *${PREFIX}achadinhos* • Drop automático segue no grupo de promoções`,
      );
    }

    if (sub === "auto" || sub === "shopee") {
      if (!isShopeeAffiliateConfigured()) {
        return sendReply(
          "⚠️ *Shopee Afiliados não configurado.* Falta SHOPEE_AFFILIATE_APP_ID + SHOPEE_AFFILIATE_SECRET no `.env` (painel Shopee Afiliados > Open API).\n\n" +
            `Para usar **Mercado Livre**, basta colar seu link oficial:\n👉 *${PREFIX}oferta add https://mercadolivre.com/sec/...*`,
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

    if (sub === "addlote" || sub === "lote") {
      const urls = rest
        .split(/\s+/)
        .map((s) => s.trim())
        .filter((s) => /^https?:\/\//i.test(s));

      if (urls.length === 0) {
        return sendReply(
          `⚠️ Cole vários links (1 por linha) após o comando:\n*${PREFIX}oferta addlote*\nhttps://mercadolivre.com/sec/...\nhttps://mercadolivre.com/sec/...`,
        );
      }

      const uniqueUrls = Array.from(new Set(urls)).slice(0, 20);
      await sendReply(`🔎 Importando *${uniqueUrls.length} link(s)* para o catálogo rotativo...`);

      const store = loadStore();
      const existingUrls = new Set(store.offers.map((o) => o.url).filter(Boolean));
      let added = 0;
      let skipped = 0;
      let withPhotos = 0;

      for (const link of uniqueUrls) {
        if (existingUrls.has(link)) {
          skipped += 1;
          continue;
        }
        let entry;
        if (isMercadoLivreUrl(link)) {
          const resolved = await resolverProdutoMercadoLivre(link);
          entry = {
            title: resolved.title || "Achadinho Mercado Livre",
            price: resolved.price || "",
            discount: resolved.discount || 0,
            imageUrl: resolved.imageUrl || "",
            url: resolved.url,
            source: "mercadolivre",
            createdAt: new Date().toISOString(),
          };
          if (entry.imageUrl) withPhotos += 1;
        } else {
          entry = { title: "Oferta Parceira", price: "", url: link, createdAt: new Date().toISOString() };
        }
        store.offers.push(entry);
        existingUrls.add(link);
        added += 1;
      }

      saveStore(store);
      return sendReply(
        `✅ Importação concluída!\n` +
          `• *${added}* oferta(s) adicionada(s) (${withPhotos} com foto automática 📸)\n` +
          (skipped > 0 ? `• *${skipped}* já existia(m) no catálogo\n` : "") +
          `• Total no catálogo: *${store.offers.length}* oferta(s)\n\n` +
          `Use *${PREFIX}oferta ver* para conferir ou *${PREFIX}oferta enviar* para testar agora.`,
      );
    }

    if (sub === "add" || sub === "adicionar") {
      if (!rest) {
        return sendReply(
          `⚠️ Use:\n• *${PREFIX}oferta add https://mercadolivre.com/sec/...* _(puxa título, preço e foto sozinho!)_\n` +
            `• *${PREFIX}oferta add Produto | R$ 49,90 | https://seu-link*`,
        );
      }
      const store = loadStore();
      const parts = rest.split("|").map((p) => p.trim()).filter(Boolean);
      let entry;

      if (parts.length === 1 && isMercadoLivreUrl(parts[0])) {
        await sendReply("🔎 Lendo título, preço e foto do produto no Mercado Livre...");
        const resolved = await resolverProdutoMercadoLivre(parts[0]);
        entry = {
          title: resolved.title || "Achadinho Mercado Livre",
          price: resolved.price || "",
          discount: resolved.discount || 0,
          imageUrl: resolved.imageUrl || "",
          url: resolved.url,
          source: "mercadolivre",
          createdAt: new Date().toISOString(),
        };
      } else if (parts.length >= 3) {
        entry = { title: parts[0], price: parts[1], url: parts.slice(2).join(" | "), createdAt: new Date().toISOString() };
      } else if (parts.length === 2 && /^https?:\/\//i.test(parts[1])) {
        entry = { title: parts[0], price: "", url: parts[1], createdAt: new Date().toISOString() };
      } else {
        entry = { text: rest, createdAt: new Date().toISOString() };
      }

      store.offers.push(entry);
      saveStore(store);
      return sendReply(
        `✅ Oferta #${store.offers.length} salva no catálogo rotativo (Qua 12h / Sáb 14h)!` +
          (entry.imageUrl ? " 📸 _(com foto automática)_" : "") +
          `\n\n${formatOfferEntry(entry, store.offers.length - 1)}`,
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
      await sendOffersDropToGroup(socket, remoteJid, { advanceCursor: true });
      return;
    }

    const offers = loadWeeklyOffers();
    if (offers.length === 0) {
      return sendReply(
        `🏷️ Nenhuma oferta de afiliado cadastrada ainda.\n\n` +
          `• *${PREFIX}oferta add https://mercadolivre.com/sec/...* _(puxa foto, preço e título sozinho!)_\n` +
          `• *${PREFIX}oferta buscar <termo>* — buscar top 5 no ML\n` +
          `• *${PREFIX}oferta enviar* — disparar 3 ofertas agora\n` +
          `• *${PREFIX}oferta del N* / *limpar*`,
      );
    }

    const list = offers.map((o, i) => formatOfferEntry(o, i)).join("\n\n");
    return sendReply(
      `🏷️ *CATÁLOGO DE OFERTAS (${offers.length})* _(dispara ${OFFERS_PER_DROP} por Drop com foto em rodízio)_:\n\n${list}\n\n` +
        `Use *${PREFIX}oferta enviar* para disparar agora ou *${PREFIX}oferta del N* para remover.`,
    );
  },
};
