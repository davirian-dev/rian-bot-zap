import { PREFIX } from "../../config.js";
import {
  fetchJson,
  formatSize,
  isModTitle,
  rankByName,
  sendFicha,
} from "../../utils/apkSources.js";

export default {
  name: "fdroid",
  description: "Busca app de código aberto no F-Droid e manda o link direto do APK",
  commands: ["fdroid", "f-droid"],
  usage: `${PREFIX}fdroid vlc`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return sendReply(
        `🟢 Usa: *${PREFIX}fdroid nome do app*\nEx.: *${PREFIX}fdroid vlc*\n\nSó app de código aberto — não tem jogo famoso nem app da Play Store.`
      );
    }

    let apps;
    try {
      const data = await fetchJson(
        `https://search.f-droid.org/api/search_apps?q=${encodeURIComponent(query)}`
      );
      apps = (data?.apps || []).filter((a) => a?.name && a?.url && !isModTitle(a.name));
    } catch {
      return sendReply("🟢 Não consegui buscar no F-Droid agora. Tenta de novo em instantes.");
    }
    if (!apps.length) {
      return sendReply(
        `🟢 Nada encontrado no F-Droid pra *${query}*.\nLá só tem app de código aberto — pra app comum usa *${PREFIX}aptoide ${query}* ou *${PREFIX}uptodown ${query}*.`
      );
    }

    const ranked = rankByName(apps, query);
    const app = ranked[0];
    const pkg = app.url.split("/packages/")[1]?.replace(/\/$/, "");

    // Versão sugerida + link direto do APK no repositório oficial.
    let version = null;
    let apkUrl = null;
    let size = null;
    if (pkg) {
      try {
        const info = await fetchJson(`https://f-droid.org/api/v1/packages/${pkg}`);
        const suggested =
          info?.packages?.find((p) => p.versionCode === info.suggestedVersionCode) ||
          info?.packages?.[0];
        if (suggested) {
          version = suggested.versionName;
          apkUrl = `https://f-droid.org/repo/${pkg}_${suggested.versionCode}.apk`;
          try {
            const head = await fetch(apkUrl, {
              method: "HEAD",
              signal: AbortSignal.timeout(10000),
            });
            size = formatSize(Number(head.headers.get("content-length")) || 0);
          } catch {
            // tamanho é opcional
          }
        }
      } catch {
        // sem a API de pacotes, ainda dá pra mandar a página do app
      }
    }

    const others = ranked
      .slice(1, 5)
      .map((a, i) => `${i + 2}. ${a.name}`)
      .join("\n");

    const text =
      `🟢 *${app.name}* (F-Droid)\n` +
      (app.summary ? `${app.summary}\n` : "") +
      (pkg ? `📦 Pacote: ${pkg}\n` : "") +
      (version ? `🔢 Versão: ${version}${size ? ` • 💾 ${size}` : ""}\n` : "") +
      `\n🔗 *Baixar APK:*\n${apkUrl || app.url}\n` +
      `📄 Página: ${app.url}` +
      (others ? `\n\n*Outros resultados:*\n${others}` : "");

    return sendFicha({ sendReply, sendImageFromURL }, app.icon, text);
  },
};
