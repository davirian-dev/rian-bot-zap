/**
 * Integração oficial com a Shopee Affiliate Open API (GraphQL — Brasil)
 * Busca automaticamente ofertas do nicho (casais/lingerie/massagem/jogos)
 * com foto, preço, % OFF e link oficial de afiliado, sem repetir produtos.
 *
 * Variáveis de ambiente necessárias (.env):
 *   SHOPEE_AFFILIATE_APP_ID=...
 *   SHOPEE_AFFILIATE_SECRET=...
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { infoLog, warningLog } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.resolve(__dirname, "../../database/shopee-affiliate-state.json");
const SHOPEE_GRAPHQL_URL = "https://open-api.affiliate.shopee.com.br/graphql";

const NICHE_KEYWORDS = [
  "lingerie sensual renda",
  "oleo de massagem corporal sensual",
  "gel termico beijavel",
  "jogo erotico casal baralho",
  "fantasia sensual lingerie",
  "kit massagem casal aromatizante",
  "vela aromatica massagem",
  "baby doll sensual renda",
  "conjuntinho lingerie luxo",
  "dado erotico jogo casal",
];

function getCredentials() {
  const appId = (process.env.SHOPEE_AFFILIATE_APP_ID || "").trim();
  const secret = (process.env.SHOPEE_AFFILIATE_SECRET || "").trim();
  return { appId, secret };
}

export function isShopeeAffiliateConfigured() {
  const { appId, secret } = getCredentials();
  return Boolean(appId && secret);
}

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, "utf-8"));
      return {
        keywordIdx: Number(parsed.keywordIdx) || 0,
        sentItemIds: Array.isArray(parsed.sentItemIds) ? parsed.sentItemIds : [],
      };
    }
  } catch (_) {}
  return { keywordIdx: 0, sentItemIds: [] };
}

function saveState(state) {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (err) {
    warningLog(`[ShopeeAffiliate] Falha ao salvar estado: ${err.message}`);
  }
}

async function shopeeGraphQL(query, variables = {}) {
  const { appId, secret } = getCredentials();
  if (!appId || !secret) {
    throw new Error("SHOPEE_AFFILIATE_APP_ID / SHOPEE_AFFILIATE_SECRET não configurados no .env");
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const bodyObj = { query, variables };
  const payload = JSON.stringify(bodyObj);
  const signature = crypto
    .createHash("sha256")
    .update(`${appId}${timestamp}${payload}${secret}`)
    .digest("hex");

  const res = await fetch(SHOPEE_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`,
    },
    body: payload,
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    throw new Error(`Shopee API HTTP ${res.status}`);
  }

  const json = await res.json();
  if (Array.isArray(json.errors) && json.errors.length > 0) {
    throw new Error(`Shopee GraphQL: ${json.errors[0]?.message || "erro desconhecido"}`);
  }
  return json.data;
}

function formatBRL(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "";
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export async function fetchNicheShopeeOffers(count = 3, customKeyword = "") {
  const state = loadState();
  const keyword =
    String(customKeyword || "").trim() ||
    NICHE_KEYWORDS[state.keywordIdx % NICHE_KEYWORDS.length];

  const query = `
    query ProductOffers($keyword: String!, $limit: Int!) {
      productOfferV2(keyword: $keyword, listType: 0, sortType: 2, page: 1, limit: $limit) {
        nodes {
          itemId
          productName
          priceMin
          priceMax
          priceDiscountRate
          ratingStar
          sales
          commissionRate
          imageUrl
          offerLink
          productLink
        }
      }
    }
  `;

  const data = await shopeeGraphQL(query, { keyword, limit: 25 });
  const nodes = Array.isArray(data?.productOfferV2?.nodes) ? data.productOfferV2.nodes : [];
  const sentSet = new Set(state.sentItemIds.map(String));

  const ranked = nodes
    .filter((n) => n && n.itemId && (n.offerLink || n.productLink))
    .filter((n) => !sentSet.has(String(n.itemId)))
    .map((n) => {
      const rating = Number(n.ratingStar) || 0;
      const discount = Number(n.priceDiscountRate) || 0;
      const comm = Number(n.commissionRate) || 0;
      const sales = Number(n.sales) || 0;
      const score = (rating >= 4.6 ? 20 : rating * 3) + discount * 0.5 + comm * 100 + Math.min(sales, 500) * 0.05;
      return { ...n, _score: score };
    })
    .sort((a, b) => b._score - a._score);

  const selected = ranked.slice(0, count);

  if (!customKeyword) {
    state.keywordIdx = (state.keywordIdx + 1) % NICHE_KEYWORDS.length;
  }
  if (selected.length > 0) {
    state.sentItemIds = [...new Set([...state.sentItemIds, ...selected.map((s) => String(s.itemId))])].slice(-200);
  }
  saveState(state);

  return { keyword, items: selected };
}

export function formatShopeeOfferCaption(item, index = 0) {
  const title = String(item.productName || "Achadinho do Club").trim();
  const priceStr = formatBRL(item.priceMin || item.priceMax);
  const discount = Number(item.priceDiscountRate) || 0;
  const rating = Number(item.ratingStar) || 0;
  const link = item.offerLink || item.productLink;

  const badgeOff = discount >= 5 ? ` *(${discount}% OFF)*` : "";
  const ratingLine = rating >= 4 ? `⭐ Nota ${rating.toFixed(1)} • ` : "";
  const salesLine = Number(item.sales) > 0 ? `🔥 ${Number(item.sales).toLocaleString("pt-BR")} vendidos` : "";
  const metaLine = `${ratingLine}${salesLine}`.trim();

  return (
    `🏷️ *ACHADINHO #${index + 1} — CLUB CASALZAUM* 🔥\n\n` +
    `*${title}*\n` +
    (priceStr ? `💰 *A partir de ${priceStr}*${badgeOff}\n` : "") +
    (metaLine ? `${metaLine}\n` : "") +
    `\n👉 *Ver oferta na Shopee:*\n${link}`
  );
}

export async function sendShopeeOffersToGroup(socket, groupJid, { count = 3, keyword = "" } = {}) {
  const { keyword: usedKeyword, items } = await fetchNicheShopeeOffers(count, keyword);
  if (!items.length) {
    return { sent: 0, keyword: usedKeyword };
  }

  let sent = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const caption = formatShopeeOfferCaption(item, i);
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 2500));
    }

    try {
      if (item.imageUrl && /^https?:\/\//i.test(item.imageUrl)) {
        await socket.sendMessage(groupJid, {
          image: { url: item.imageUrl },
          caption,
        });
      } else {
        await socket.sendMessage(groupJid, { text: caption });
      }
      sent += 1;
    } catch (imgErr) {
      warningLog(`[ShopeeAffiliate] Fallback texto para item ${item.itemId}: ${imgErr.message}`);
      await socket.sendMessage(groupJid, { text: caption });
      sent += 1;
    }
  }

  infoLog(`[ShopeeAffiliate] ${sent} oferta(s) enviada(s) para ${groupJid} (tema: "${usedKeyword}").`);
  return { sent, keyword: usedKeyword };
}
