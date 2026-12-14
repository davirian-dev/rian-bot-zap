import { PREFIX } from "../../config.js";
import { fetchText, isModTitle, stripTags } from "../../utils/apkSources.js";

// A APKMirror bloqueia busca automática (Cloudflare) a partir do servidor.
// Tentamos buscar; se bloquear, mandamos a busca oficial já preenchida
// pra pessoa abrir no navegador e escolher a versão.
export default {
  name: "apkmirror",
  description: "Busca app Android na APKMirror (versões antigas e atualizações)",
  commands: ["apkmirror"],
  usage: `${PREFIX}apkmirror whatsapp`,
  handle: async ({ fullArgs, sendReply }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return sendReply(
        `🪞 Usa: *${PREFIX}apkmirror nome do app*\nEx.: *${PREFIX}apkmirror whatsapp*`
      );
    }

    const searchUrl = `https://www.apkmirror.com/?post_type=app_release&searchtype=apk&s=${encodeURIComponent(query)}`;

    try {
      const html = await fetchText(searchUrl, 10000);
      const results = [];
      const seen = new Set();
      for (const m of html.matchAll(/href="(\/apk\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
        const name = stripTags(m[2]);
        const url = `https://www.apkmirror.com${m[1]}`;
        if (!name || name.length < 3 || seen.has(url) || isModTitle(name)) continue;
        seen.add(url);
        results.push({ name, url });
        if (results.length >= 5) break;
      }
      if (results.length) {
        return sendReply(
          `🪞 *APKMIRROR: ${query}*\n\n` +
            results.map((r, i) => `${i + 1}. *${r.name}*\n${r.url}`).join("\n\n") +
            `\n\n⚠️ Escolhe a versão/variante do teu aparelho na página. Pacote .apkm precisa do APKMirror Installer.`
        );
      }
    } catch {
      // Cloudflare bloqueou a busca automática: cai pro link de busca abaixo.
    }

    return sendReply(
      `🪞 *APKMIRROR: ${query}*\n\n` +
        `A APKMirror bloqueia busca automática, então abre a busca já preenchida:\n${searchUrl}\n\n` +
        `Lá tu escolhe o app e a versão (boa pra versão antiga ou atualização que ainda não chegou). ` +
        `Pacote .apkm precisa do APKMirror Installer.\n\n` +
        `Pra link direto aqui no chat: *${PREFIX}aptoide ${query}* ou *${PREFIX}uptodown ${query}*`
    );
  },
};
