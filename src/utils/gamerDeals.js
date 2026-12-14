// Fontes gamer gratuitas e sem chave: Epic, CheapShark e cotação USD/BRL.
// Compartilhado pelos comandos !epicgratis/!promojogo e pela automação de promoções.
const UA = "ClubCasalzaumBot/1.0 (WhatsApp community bot)";

async function fetchJson(url, timeout = 15000) {
  const r = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(timeout),
  });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r.json();
}

function epicOfferDates(offers) {
  const out = [];
  for (const group of offers || []) {
    for (const offer of group.promotionalOffers || []) {
      if (offer.discountSetting?.discountPercentage === 0) {
        out.push({ start: offer.startDate, end: offer.endDate });
      }
    }
  }
  return out;
}

export async function getEpicFreeGames() {
  const data = await fetchJson(
    "https://store-site-backend-static-ipv4.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR&allowCountries=BR"
  );
  const elements = data?.data?.Catalog?.searchStore?.elements || [];
  const now = Date.now();
  const current = [];
  const upcoming = [];

  for (const el of elements) {
    const slug = typeof el.productSlug === "string" && el.productSlug ? el.productSlug : null;
    const image =
      (el.keyImages || []).find((i) => i.type === "OfferImageWide")?.url ||
      (el.keyImages || []).find((i) => i.type === "DieselStoreFrontWide")?.url ||
      el.keyImages?.[0]?.url ||
      null;
    const game = {
      title: el.title,
      url: slug
        ? `https://store.epicgames.com/pt-BR/p/${slug}`
        : "https://store.epicgames.com/pt-BR/free-games",
      image,
    };
    for (const { start, end } of epicOfferDates(el.promotions?.promotionalOffers)) {
      if (new Date(start).getTime() <= now && now < new Date(end).getTime()) {
        current.push({ ...game, end });
      }
    }
    for (const { start, end } of epicOfferDates(el.promotions?.upcomingPromotionalOffers)) {
      if (new Date(start).getTime() > now) upcoming.push({ ...game, start, end });
    }
  }
  return { current, upcoming };
}

let storesCache = null;
async function cheapSharkStores() {
  if (storesCache) return storesCache;
  try {
    const stores = await fetchJson("https://www.cheapshark.com/api/1.0/stores");
    storesCache = new Map(stores.map((s) => [String(s.storeID), s.storeName]));
  } catch {
    storesCache = new Map();
  }
  return storesCache;
}

export async function getCheapSharkDeals(query = "") {
  const params = new URLSearchParams({ pageSize: "30", onSale: "1" });
  if (query) {
    params.set("title", query);
    params.set("sortBy", "Price");
  } else {
    params.set("sortBy", "Deal Rating");
  }
  const [deals, stores] = await Promise.all([
    fetchJson(`https://www.cheapshark.com/api/1.0/deals?${params}`),
    cheapSharkStores(),
  ]);

  const q = query.toLowerCase();
  const byGame = new Map();
  for (const deal of deals || []) {
    const item = {
      title: deal.title,
      store: stores.get(String(deal.storeID)) || `Loja ${deal.storeID}`,
      salePrice: Number(deal.salePrice),
      normalPrice: Number(deal.normalPrice),
      savings: Number(deal.savings),
      dealRating: Number(deal.dealRating),
      metacritic: Number(deal.metacriticScore) || null,
      thumb: deal.thumb || null,
      url: `https://www.cheapshark.com/redirect?dealID=${deal.dealID}`,
    };
    const current = byGame.get(deal.gameID);
    if (!current || item.salePrice < current.salePrice) byGame.set(deal.gameID, item);
  }

  const list = [...byGame.values()];
  if (query) {
    const score = (d) => {
      const t = d.title.toLowerCase();
      return (t === q ? 100 : t.startsWith(q) ? 60 : t.includes(q) ? 40 : 0) + d.savings / 10;
    };
    list.sort((a, b) => score(b) - score(a) || a.salePrice - b.salePrice);
  } else {
    list.sort((a, b) => b.dealRating - a.dealRating || b.savings - a.savings);
  }
  return list;
}

let usdCache = { value: null, at: 0 };
export async function getUsdBrl() {
  if (usdCache.value && Date.now() - usdCache.at < 60 * 60 * 1000) return usdCache.value;
  const sources = [
    async () => {
      const d = await fetchJson("https://economia.awesomeapi.com.br/json/last/USD-BRL", 8000);
      return Number(d?.USDBRL?.bid);
    },
    async () => {
      const d = await fetchJson("https://api.frankfurter.app/latest?from=USD&to=BRL", 8000);
      return Number(d?.rates?.BRL);
    },
  ];
  for (const source of sources) {
    try {
      const value = await source();
      if (value > 0) {
        usdCache = { value, at: Date.now() };
        return value;
      }
    } catch {
      // Tenta a próxima fonte.
    }
  }
  return null;
}

// Melhor preço atual de um jogo específico (CheapShark /games + detalhe
// da oferta). Usado pela wishlist: diferente de getCheapSharkDeals, acha
// o jogo mesmo fora de promoção. Retorna null se não encontrar.
export async function getCheapSharkBestPrice(title) {
  const query = String(title || "").trim();
  if (!query) return null;
  const games = await fetchJson(
    `https://www.cheapshark.com/api/1.0/games?title=${encodeURIComponent(query)}&limit=10`
  );
  if (!Array.isArray(games) || !games.length) return null;

  const q = query.toLowerCase();
  const score = (g) => {
    const t = String(g.external || "").toLowerCase();
    return t === q ? 100 : t.startsWith(q) ? 60 : t.includes(q) ? 40 : 0;
  };
  const best = [...games].sort((a, b) => score(b) - score(a))[0];
  if (!best?.cheapestDealID) return null;

  const [deal, stores] = await Promise.all([
    fetchJson(
      `https://www.cheapshark.com/api/1.0/deals?id=${encodeURIComponent(best.cheapestDealID)}`
    ).catch(() => null),
    cheapSharkStores(),
  ]);
  const info = deal?.gameInfo || {};
  const salePrice = Number(info.salePrice ?? best.cheapest);
  if (!Number.isFinite(salePrice)) return null;

  return {
    title: info.name || best.external || query,
    gameID: best.gameID,
    store: stores.get(String(info.storeID)) || (info.storeID ? `Loja ${info.storeID}` : null),
    salePrice,
    normalPrice: Number(info.retailPrice) || null,
    thumb: info.thumb || best.thumb || null,
    url: `https://www.cheapshark.com/redirect?dealID=${best.cheapestDealID}`,
  };
}

export function formatBrl(value) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatDateTimePt(iso) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
