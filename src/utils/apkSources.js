// Utilitários compartilhados das buscas de APK (!uptodown, !fdroid, !apkpure, !apkmirror).
// Só app original: resultado modificado é filtrado aqui.

const MOD_PATTERN =
  /\bmod\b|modificado|modificada|dinheiro infinito|premium liberado|premium desbloqueado|unlocked|hacked|cheat|menu mod|god mode|\b(?:gb|fm|yo|delta|hi) ?whatsapp\b|whatsapp plus/i;

export function isModTitle(name) {
  return MOD_PATTERN.test(name || "");
}

export function decodeEntities(text) {
  return (text || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .trim();
}

export function stripTags(html) {
  return decodeEntities((html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
}

export async function fetchText(url, timeoutMs = 15000) {
  const r = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
      "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r.text();
}

export async function fetchJson(url, timeoutMs = 15000) {
  return JSON.parse(await fetchText(url, timeoutMs));
}

// Ordena por semelhança do nome com a busca, mantendo a ordem da fonte como desempate.
export function rankByName(items, query, getName = (i) => i.name) {
  const q = query.toLowerCase();
  return items
    .map((item, index) => {
      const name = (getName(item) || "").toLowerCase();
      let score = -index;
      if (name === q) score += 1000;
      if (name.startsWith(q)) score += 600;
      if (name.includes(q)) score += 400;
      for (const token of q.split(/\s+/)) if (token && name.includes(token)) score += 100;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);
}

export function formatSize(bytes) {
  if (!bytes) return null;
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

// Manda a ficha com o ícone do app; se a imagem falhar, manda só o texto.
export async function sendFicha({ sendReply, sendImageFromURL }, icon, text) {
  if (icon && sendImageFromURL) {
    try {
      return await sendImageFromURL(icon, text);
    } catch {
      // cai pro texto abaixo
    }
  }
  return sendReply(text);
}
