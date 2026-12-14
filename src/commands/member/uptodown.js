import { PREFIX } from "../../config.js";
import {
  decodeEntities,
  fetchText,
  isModTitle,
  rankByName,
  sendFicha,
} from "../../utils/apkSources.js";

// Busca na Uptodown BR e lê os cartões de resultado.
async function searchUptodown(query) {
  const html = await fetchText(
    `https://br.uptodown.com/android/search?query=${encodeURIComponent(query)}`
  );
  const items = [];
  const seen = new Set();
  const pattern =
    /location\.href='(https:\/\/[a-z0-9-]+\.br\.uptodown\.com\/android)'[\s\S]*?alt="Ícone de ([^"]+)"[^>]*src="([^"]+)"/g;
  for (const m of html.matchAll(pattern)) {
    const [, url, name, icon] = m;
    if (seen.has(url) || isModTitle(name)) continue;
    seen.add(url);
    items.push({ url, name: decodeEntities(name), icon: decodeEntities(icon) });
  }
  return items;
}

// Ficha do app: JSON-LD da página (nome, versão, desenvolvedor, nota) + tamanho.
async function appInfo(url) {
  const html = await fetchText(url);
  let info = {};
  const ld = html.match(/application\/ld\+json[^>]*>([\s\S]*?)<\/script>/);
  if (ld) {
    try {
      info = JSON.parse(ld[1])?.mainEntity || {};
    } catch {
      info = {};
    }
  }
  const size = html.match(/([0-9]+[.,][0-9]+ ?MB)/)?.[1] || null;
  return { info, size };
}

export default {
  name: "uptodown",
  description: "Busca app/jogo Android na Uptodown e manda o link pra baixar",
  commands: ["uptodown"],
  usage: `${PREFIX}uptodown spotify`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return sendReply(`⬇️ Usa: *${PREFIX}uptodown nome do app*\nEx.: *${PREFIX}uptodown spotify*`);
    }

    let items;
    try {
      items = await searchUptodown(query);
    } catch {
      return sendReply("⬇️ Não consegui buscar na Uptodown agora. Tenta de novo em instantes.");
    }
    if (!items.length) {
      return sendReply(`⬇️ Nada encontrado na Uptodown pra *${query}*.`);
    }

    const ranked = rankByName(items, query);
    const app = ranked[0];

    let version = null;
    let developer = null;
    let rating = null;
    let size = null;
    try {
      const { info, size: foundSize } = await appInfo(app.url);
      version = info.softwareVersion || null;
      developer = info.author?.name || null;
      rating = info.aggregateRating?.ratingValue || null;
      size = foundSize;
    } catch {
      // ficha é opcional; o link de download continua valendo
    }

    const others = ranked
      .slice(1, 5)
      .map((a, i) => `${i + 2}. ${a.name}`)
      .join("\n");

    const text =
      `⬇️ *${app.name}* (Uptodown)\n` +
      (developer ? `👨‍💻 ${developer}\n` : "") +
      (version ? `🔢 Versão: ${version}${size ? ` • 💾 ${size}` : ""}\n` : size ? `💾 ${size}\n` : "") +
      (rating ? `⭐ ${rating}/5\n` : "") +
      `\n🔗 *Baixar:*\n${app.url}/download\n` +
      `📄 Página: ${app.url}` +
      (others ? `\n\n*Outros resultados:*\n${others}` : "") +
      `\n\n⚠️ Confere desenvolvedor e versão antes de instalar.`;

    return sendFicha({ sendReply, sendImageFromURL }, app.icon, text);
  },
};
