/**
 * Helper de Afiliados Mercado Livre (somente leitura no cadastro `!oferta add <link>`).
 * O link salvo e enviado no grupo é SEMPRE o link oficial original do afiliado (mercadolivre.com/sec/...).
 */

import { warningLog } from "../utils/logger.js";

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

export function isMercadoLivreUrl(url = "") {
  return /^https?:\/\/([^/]*\.)?(mercadolivre\.com(\.br)?|mercadolibre\.com(\.br)?|meli\.la)\//i.test(
    String(url || "").trim(),
  );
}

function formatBRL(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "";
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function decodeHtmlEntities(str = "") {
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function extractMeta(html, prop) {
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`,
    "i",
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`,
    "i",
  );
  const m = html.match(re1) || html.match(re2);
  return m ? decodeHtmlEntities(m[1]) : "";
}

function extractPriceFromHtml(html = "") {
  const jsonLdPrice = html.match(/"price"\s*:\s*"?(\d+(?:\.\d+)?)"?/i);
  if (jsonLdPrice) return Number(jsonLdPrice[1]);
  const metaPrice = extractMeta(html, "product:price:amount");
  if (metaPrice && Number(metaPrice) > 0) return Number(metaPrice);
  return 0;
}

export async function resolverProdutoMercadoLivre(affiliateUrl) {
  const cleanUrl = String(affiliateUrl || "").trim();
  const result = {
    title: "",
    price: "",
    discount: 0,
    imageUrl: "",
    url: cleanUrl,
    source: "mercadolivre",
  };

  try {
    const res = await fetch(cleanUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept-Language": "pt-BR,pt;q=0.9",
      },
      signal: AbortSignal.timeout(15_000),
    });

    const finalUrl = res.url || cleanUrl;
    const html = await res.text().catch(() => "");

    // 1. Tenta extrair o ID MLB da URL final ou do HTML e consultar a API pública de itens
    const mlbMatch =
      finalUrl.match(/MLB-?(\d{6,14})/i) ||
      html.match(/MLB(\d{6,14})/i);

    if (mlbMatch) {
      const itemId = `MLB${mlbMatch[1]}`;
      try {
        const apiRes = await fetch(`https://api.mercadolibre.com/items/${itemId}`, {
          headers: { "User-Agent": BROWSER_UA },
          signal: AbortSignal.timeout(10_000),
        });
        if (apiRes.ok) {
          const item = await apiRes.json();
          if (item?.title) result.title = String(item.title).trim();
          if (Number(item?.price) > 0) {
            result.price = formatBRL(item.price);
            if (Number(item?.original_price) > Number(item.price)) {
              result.discount = Math.round(
                ((item.original_price - item.price) / item.original_price) * 100,
              );
            }
          }
          const pic =
            item?.pictures?.[0]?.secure_url ||
            item?.pictures?.[0]?.url ||
            item?.thumbnail ||
            "";
          if (pic) result.imageUrl = String(pic).replace(/^http:\/\//i, "https://");
        }
      } catch (_) {}
    }

    // 2. Complementa com OpenGraph / JSON-LD da página caso a API não tenha retornado tudo
    if (!result.title && html) {
      const ogTitle = extractMeta(html, "og:title");
      result.title = ogTitle.replace(/\s*\|\s*Mercado\s*Livre.*$/i, "").trim();
    }
    if (!result.imageUrl && html) {
      const ogImage = extractMeta(html, "og:image");
      if (ogImage && /^https?:\/\//i.test(ogImage)) {
        result.imageUrl = ogImage;
      }
    }
    if (!result.price && html) {
      const parsedPrice = extractPriceFromHtml(html);
      if (parsedPrice > 0) result.price = formatBRL(parsedPrice);
    }
  } catch (err) {
    warningLog(`[MercadoLivre] Falha ao ler metadados de ${cleanUrl}: ${err.message}`);
  }

  return result;
}

export async function buscarProdutosML(termo, limit = 5) {
  const q = String(termo || "").trim();
  if (!q) return [];

  const url = `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(q)}&limit=${Math.min(limit, 10)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": BROWSER_UA },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Mercado Livre API HTTP ${res.status}`);
  }
  const data = await res.json();
  const list = Array.isArray(data?.results) ? data.results : [];

  return list.slice(0, limit).map((item) => {
    const price = Number(item.price) || 0;
    const orig = Number(item.original_price) || 0;
    const discount = orig > price ? Math.round(((orig - price) / orig) * 100) : 0;
    return {
      id: item.id,
      title: String(item.title || "").trim(),
      price: formatBRL(price),
      discount,
      permalink: item.permalink || "",
      thumbnail: String(item.thumbnail || "").replace(/^http:\/\//i, "https://"),
    };
  });
}
