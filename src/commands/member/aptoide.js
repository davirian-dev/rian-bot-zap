import { PREFIX } from "../../config.js";

const API = "https://ws75.aptoide.com/api/7/apps/search";

function formatDownloads(n) {
  if (!n) return "—";
  if (n >= 1e9) return `${(n / 1e9).toFixed(n % 1e9 ? 1 : 0)} bi`;
  if (n >= 1e6) return `${Math.round(n / 1e6)} mi`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} mil`;
  return String(n);
}

function formatSize(bytes) {
  if (!bytes) return "—";
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function score(app, query) {
  const name = (app.name || "").toLowerCase();
  const q = query.toLowerCase();
  let s = 0;
  if (name === q) s += 100;
  if (name.startsWith(q)) s += 60;
  if (name.includes(q)) s += 40;
  for (const token of q.split(/\s+/)) if (token && name.includes(token)) s += 10;
  s += Math.log10((app.stats?.downloads || 0) + 1) * 8;
  return s;
}

async function searchAptoide(query) {
  const urls = [
    `${API}?query=${encodeURIComponent(query)}&limit=20`,
    `${API}?query=${encodeURIComponent(query)}&limit=20&store_names=apps`,
  ];
  const results = await Promise.allSettled(
    urls.map(async (url) => {
      const r = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw new Error(`Aptoide ${r.status}`);
      const data = await r.json();
      return data?.datalist?.list || [];
    })
  );

  const byPackage = new Map();
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const app of result.value) {
      // Só arquivo marcado como confiável pela Aptoide e com link direto.
      if (app?.file?.malware?.rank !== "TRUSTED" || !app?.file?.path) continue;
      const key = app.package || app.id;
      const current = byPackage.get(key);
      if (!current || score(app, query) > score(current, query)) {
        byPackage.set(key, app);
      }
    }
  }
  return [...byPackage.values()].sort((a, b) => score(b, query) - score(a, query));
}

export default {
  name: "aptoide",
  description: "Busca app/jogo Android na Aptoide e manda o link do APK",
  commands: ["aptoide", "aptoidelink", "apk"],
  usage: `${PREFIX}aptoide free fire`,
  handle: async ({ fullArgs, command, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return sendReply(
        `📲 Usa: *${PREFIX}aptoide nome do app*\nEx.: *${PREFIX}aptoide free fire*\n\n*${PREFIX}aptoidelink nome* ➔ só os links diretos`
      );
    }

    let apps;
    try {
      apps = await searchAptoide(query);
    } catch {
      return sendReply("📲 Não consegui buscar na Aptoide agora. Tenta de novo em instantes.");
    }
    if (!apps.length) {
      return sendReply(`📲 Nada confiável encontrado na Aptoide pra *${query}*.`);
    }

    const top = apps.slice(0, 5);

    if (command === "aptoidelink") {
      const lines = top.map(
        (app, i) =>
          `${i + 1}. *${app.name}* (v${app.file.vername || "?"}, ${formatSize(app.size)})\n${app.file.path}`
      );
      return sendReply(
        `📲 *APTOIDE: ${query}*\n\n${lines.join("\n\n")}\n\n⚠️ Confere nome e pacote antes de instalar — só mostro arquivo marcado como confiável.`
      );
    }

    const app = top[0];
    const rating = app.stats?.rating?.avg
      ? `⭐ ${Number(app.stats.rating.avg).toFixed(1)}`
      : "⭐ sem avaliação";
    const others = top
      .slice(1)
      .map((a, i) => `${i + 2}. ${a.name} — v${a.file.vername || "?"} • ${formatSize(a.size)}`)
      .join("\n");

    const text =
      `📲 *${app.name}*\n` +
      `👨‍💻 ${app.developer?.name || "Desenvolvedor não informado"}\n` +
      `📦 Pacote: ${app.package || "—"}\n` +
      `🔢 Versão: ${app.file.vername || "?"} • 💾 ${formatSize(app.size)}\n` +
      `⬇️ Downloads: ${formatDownloads(app.stats?.downloads)} • ${rating}\n\n` +
      `🔗 *Baixar APK:*\n${app.file.path}` +
      (others ? `\n\n*Outros resultados:*\n${others}\n\nPra link de outro: *${PREFIX}aptoidelink ${query}*` : "") +
      `\n\n⚠️ Confere desenvolvedor e pacote antes de instalar. Só mostro arquivo marcado como confiável pela Aptoide.`;

    if (app.icon && sendImageFromURL) {
      try {
        return await sendImageFromURL(app.icon, text);
      } catch {
        // Se o ícone falhar, manda só o texto.
      }
    }
    return sendReply(text);
  },
};
