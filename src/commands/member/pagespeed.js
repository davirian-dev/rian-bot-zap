import { PREFIX } from "../../config.js";
import { SITES_DO_DAVI, normalizarUrl } from "../../services/devMonitor.js";

// !pagespeed — nota mobile do PageSpeed Insights (Google).
// Cota pública sem chave; PAGESPEED_API_KEY do .env se existir (sobe a cota).
// Cache de 1h por URL porque a análise demora e a cota pública é curta.

const cache = new Map(); // url -> { texto, expira }
const CACHE_MS = 60 * 60 * 1000;

function nota(categorias, id) {
  const score = categorias?.[id]?.score;
  return typeof score === "number" ? Math.round(score * 100) : null;
}

function iconeNota(n) {
  if (n === null) return "⚪";
  if (n >= 90) return "🟢";
  if (n >= 50) return "🟡";
  return "🔴";
}

export function montarPagespeed(url, dados) {
  const categorias = dados?.lighthouseResult?.categories || {};
  const auditorias = dados?.lighthouseResult?.audits || {};
  const linhas = [
    ["performance", "⚡ Performance"],
    ["accessibility", "♿ Acessibilidade"],
    ["best-practices", "🛡️ Boas práticas"],
    ["seo", "🔍 SEO"],
  ]
    .map(([id, rotulo]) => {
      const n = nota(categorias, id);
      return n === null ? null : `${iconeNota(n)} ${rotulo}: *${n}/100*`;
    })
    .filter(Boolean);

  const metricas = [];
  const lcp = auditorias["largest-contentful-paint"]?.displayValue;
  const cls = auditorias["cumulative-layout-shift"]?.displayValue;
  const fcp = auditorias["first-contentful-paint"]?.displayValue;
  const tbt = auditorias["total-blocking-time"]?.displayValue;
  if (lcp) metricas.push(`LCP ${lcp}`);
  if (fcp) metricas.push(`FCP ${fcp}`);
  if (cls) metricas.push(`CLS ${cls}`);
  if (tbt) metricas.push(`TBT ${tbt}`);

  return (
    `📱 *PAGESPEED (mobile)*\n🌐 ${url.hostname}${url.pathname === "/" ? "" : url.pathname}\n\n` +
    linhas.join("\n") +
    (metricas.length ? `\n\n📐 ${metricas.join(" • ")}` : "") +
    `\n\n_Relatório completo: https://pagespeed.web.dev/analysis?url=${encodeURIComponent(url.href)}_`
  );
}

export default {
  name: "pagespeed",
  description: "Nota mobile do PageSpeed Insights (performance, acessibilidade, SEO)",
  commands: ["pagespeed", "velocidade"],
  usage: `${PREFIX}pagespeed exemplo.com`,
  handle: async ({ fullArgs, sendReply }) => {
    const url = normalizarUrl(fullArgs);
    if (!url) {
      const exemplos = SITES_DO_DAVI.slice(0, 2)
        .map((s) => `*${PREFIX}pagespeed ${new URL(s.url).hostname}*`)
        .join("\n");
      return sendReply(
        `📱 Usa: *${PREFIX}pagespeed site.com*\nEx.:\n${exemplos}\nEu meço a nota mobile (performance, acessibilidade, boas práticas e SEO). Demora uns 20–40s.`
      );
    }

    const emCache = cache.get(url.href);
    if (emCache && emCache.expira > Date.now()) return sendReply(emCache.texto);

    const params = new URLSearchParams({
      url: url.href,
      strategy: "mobile",
    });
    for (const cat of ["performance", "accessibility", "best-practices", "seo"]) {
      params.append("category", cat);
    }
    const chave = process.env.PAGESPEED_API_KEY;
    if (chave) params.set("key", chave);

    try {
      const r = await fetch(
        `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params}`,
        { signal: AbortSignal.timeout(90000) }
      );
      if (r.status === 429) {
        return sendReply(
          "📱 A cota pública do PageSpeed estourou por agora. Espera alguns minutos e tenta de novo."
        );
      }
      if (!r.ok) throw new Error(String(r.status));
      const dados = await r.json();
      if (!dados?.lighthouseResult?.categories) throw new Error("sem-resultado");
      const texto = montarPagespeed(url, dados);
      cache.set(url.href, { texto, expira: Date.now() + CACHE_MS });
      return sendReply(texto);
    } catch (e) {
      if (e?.name === "TimeoutError") {
        return sendReply("📱 O PageSpeed demorou demais dessa vez. Tenta de novo em alguns minutos.");
      }
      return sendReply(
        `📱 Não consegui medir *${url.hostname}* agora (site fora do ar ou PageSpeed instável). Tenta de novo em alguns minutos.`
      );
    }
  },
};
