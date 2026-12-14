import { PREFIX } from "../../config.js";
import {
  decodeEntities,
  fetchText,
  isModTitle,
  rankByName,
  sendFicha,
  stripTags,
} from "../../utils/apkSources.js";

// Busca no APKPure e lê os cartões de resultado. Só app original:
// resultado com MOD/modificado no nome é descartado.
async function searchApkPure(query) {
  // A busca /br/ é a que responde a partir do servidor (a global cai no Cloudflare).
  const html = await fetchText(`https://apkpure.com/br/search?q=${encodeURIComponent(query)}`);
  const items = [];
  const seen = new Set();
  const pattern =
    /href="https:\/\/apkpure\.com\/(?:br\/)?([a-z0-9-]+)\/([a-zA-Z0-9_.]+)"[^>]*>\s*<p class="p1">([\s\S]*?)<\/p>\s*<\/a>\s*<p class="p2">([\s\S]*?)<\/p>/g;
  for (const m of html.matchAll(pattern)) {
    const [, slug, pkg, rawName, rawDev] = m;
    // Ícone é o último src de imagem antes do cartão.
    const before = html.slice(Math.max(0, m.index - 2000), m.index);
    const icon = [...before.matchAll(/src="(https:\/\/image[^"]+)"/g)].at(-1)?.[1] || null;
    const name = stripTags(rawName);
    if (!name || seen.has(pkg) || isModTitle(name)) continue;
    seen.add(pkg);
    items.push({
      name,
      developer: stripTags(rawDev),
      icon: decodeEntities(icon),
      slug,
      pkg,
      url: `https://apkpure.com/${slug}/${pkg}`,
    });
  }
  return items;
}

export default {
  name: "apkpure",
  description: "Busca app/jogo Android no APKPure (só original) e manda o link pra baixar",
  commands: ["apkpure"],
  usage: `${PREFIX}apkpure capcut`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return sendReply(`🟩 Usa: *${PREFIX}apkpure nome do app*\nEx.: *${PREFIX}apkpure capcut*`);
    }

    let items;
    try {
      items = await searchApkPure(query);
    } catch {
      return sendReply("🟩 Não consegui buscar no APKPure agora. Tenta de novo em instantes.");
    }
    if (!items.length) {
      return sendReply(
        `🟩 Nada original encontrado no APKPure pra *${query}* (resultado modificado eu não mostro).`
      );
    }

    const ranked = rankByName(items, query);
    const app = ranked[0];

    // Versão e tamanho vêm da página do app.
    let version = null;
    let size = null;
    try {
      const html = await fetchText(app.url);
      version = html.match(/Version ([0-9][0-9A-Za-z.\-]*)/)?.[1] || null;
      size = html.match(/([0-9]+[.,][0-9]+ ?MB)/)?.[1] || null;
    } catch {
      // ficha é opcional
    }

    const others = ranked
      .slice(1, 5)
      .map((a, i) => `${i + 2}. ${a.name}`)
      .join("\n");

    const text =
      `🟩 *${app.name}* (APKPure)\n` +
      (app.developer ? `👨‍💻 ${app.developer}\n` : "") +
      `📦 Pacote: ${app.pkg}\n` +
      (version ? `🔢 Versão: ${version}${size ? ` • 💾 ${size}` : ""}\n` : size ? `💾 ${size}\n` : "") +
      `\n🔗 *Baixar:*\n${app.url}/download\n` +
      `📄 Página: ${app.url}` +
      (others ? `\n\n*Outros resultados:*\n${others}` : "") +
      `\n\n⚠️ Só mostro app original. Confere desenvolvedor e pacote antes de instalar.`;

    return sendFicha({ sendReply, sendImageFromURL }, app.icon, text);
  },
};
