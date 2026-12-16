// Monitor dev universal: saúde dos sites do dono + certificado TLS.
// Só leitura (HTTP/TLS público) — não expõe segredo nem dado interno.

import tls from "node:tls";

// Sites do Davi conferidos no código (clubCatalog, kamaclub, promoGamerFutebol,
// weeklyAgenda, middlewares) em 14/12/2026. Não inventar domínio aqui:
// só entra site que constar no código/config dele.
export const SITES_DO_DAVI = [
  { nome: "Club Casalzaum", url: "https://clubcasalzaum.vercel.app" },
  {
    nome: "Bola na Rede",
    url: process.env.BOLA_NA_REDE_URL || "https://bola-na-rede-psi.vercel.app",
  },
  { nome: "KamaClub", url: "https://kamaclub-casalzaum.vercel.app" },
  { nome: "Casalzaum VIP", url: "https://casalzaumofcvip.vercel.app" },
  { nome: "Bio / Links", url: "https://casalzaumofc.vercel.app" },
  { nome: "Davirian (FutGamer & Tech)", url: "https://davirian.live" },
  { nome: "Acervo Digital VIP", url: "https://vip.davirian.live" },
];

const STATUS_CACHE_MS = 60 * 1000;
const SSL_CACHE_MS = 10 * 60 * 1000;
let statusCache = null; // { resultados, expira }
const sslCache = new Map(); // host -> { resultado, expira }

export function formatarUptime(segundos) {
  const s = Math.max(0, Math.floor(segundos || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

export function formatarBytes(bytes) {
  if (!Number.isFinite(bytes)) return "?";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1).replace(".", ",")} GB`;
  return `${Math.round(mb)} MB`;
}

export function tempoRelativo(epochMs) {
  if (!epochMs) return "?";
  const diff = Date.now() - epochMs;
  if (diff < 60 * 1000) return "agora há pouco";
  const min = Math.floor(diff / 60000);
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h${min % 60 ? ` ${min % 60}min` : ""}`;
  const d = Math.floor(h / 24);
  return `há ${d} dia${d > 1 ? "s" : ""}`;
}

export function normalizarHost(entrada) {
  let texto = (entrada || "").trim().split(/\s+/)[0] || "";
  if (!texto) return null;
  if (!/^https?:\/\//i.test(texto)) texto = `https://${texto}`;
  try {
    const url = new URL(texto);
    if (!url.hostname.includes(".")) return null;
    return url.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function normalizarUrl(entrada) {
  let texto = (entrada || "").trim().split(/\s+/)[0] || "";
  if (!texto) return null;
  if (!/^https?:\/\//i.test(texto)) texto = `https://${texto}`;
  try {
    const url = new URL(texto);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (!url.hostname.includes(".")) return null;
    return url;
  } catch {
    return null;
  }
}

async function checarUmSite(site) {
  const inicio = Date.now();
  try {
    const r = await fetch(site.url, {
      redirect: "follow",
      headers: { "User-Agent": "RianBotZap/1.0 (status check)" },
      signal: AbortSignal.timeout(8000),
    });
    const ms = Date.now() - inicio;
    try {
      await r.body?.cancel();
    } catch {
      /* corpo já fechado */
    }
    return { ...site, ok: r.status < 400, status: r.status, ms };
  } catch (e) {
    return {
      ...site,
      ok: false,
      status: null,
      ms: Date.now() - inicio,
      erro: e?.name === "TimeoutError" ? "timeout" : "sem resposta",
    };
  }
}

export async function checarSites() {
  if (statusCache && statusCache.expira > Date.now()) {
    return { resultados: statusCache.resultados, cache: true };
  }
  const resultados = await Promise.all(SITES_DO_DAVI.map(checarUmSite));
  statusCache = { resultados, expira: Date.now() + STATUS_CACHE_MS };
  return { resultados, cache: false };
}

export function checarSsl(host) {
  const emCache = sslCache.get(host);
  if (emCache && emCache.expira > Date.now()) {
    return Promise.resolve(emCache.resultado);
  }
  return new Promise((resolve) => {
    let resolvido = false;
    const terminar = (resultado) => {
      if (resolvido) return;
      resolvido = true;
      sslCache.set(host, { resultado, expira: Date.now() + SSL_CACHE_MS });
      resolve(resultado);
    };
    let socket;
    try {
      socket = tls.connect(
        // nosemgrep: problem-based-packs.insecure-transport.js-node.bypass-tls-verification.bypass-tls-verification
        {
          host,
          port: 443,
          servername: host,
          // false pra conseguir ler o certificado mesmo vencido/inválido
          // e reportar o problema em vez de só falhar a conexão.
          // Intencional: le o certificado mesmo vencido e reporta authorized/erro; nenhum dado e enviado.
          rejectUnauthorized: false,
          timeout: 8000,
        },
        () => {
          const cert = socket.getPeerCertificate();
          const autorizado = socket.authorized;
          const erroAuth = socket.authorizationError
            ? String(socket.authorizationError)
            : null;
          socket.destroy();
          if (!cert || !cert.valid_to) {
            return terminar({ host, ok: false, erro: "sem certificado" });
          }
          const validoAte = new Date(cert.valid_to);
          const dias = Math.floor((validoAte.getTime() - Date.now()) / 86400000);
          terminar({
            host,
            ok: true,
            validoAte,
            dias,
            emissor: cert.issuer?.O || cert.issuer?.CN || null,
            autorizado,
            erroAuth,
          });
        }
      );
    } catch {
      return terminar({ host, ok: false, erro: "falha ao conectar" });
    }
    socket.on("timeout", () => {
      socket.destroy();
      terminar({ host, ok: false, erro: "timeout" });
    });
    socket.on("error", () => {
      terminar({ host, ok: false, erro: "sem resposta na porta 443" });
    });
  });
}

export function linhaSsl(r) {
  if (!r.ok) return `❌ *${r.host}* — não consegui ler o certificado (${r.erro})`;
  const data = r.validoAte.toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
  let icone = "🔒";
  let aviso = "";
  if (r.dias < 0) {
    icone = "🚨";
    aviso = " — *VENCIDO!*";
  } else if (r.dias < 15) {
    icone = "⚠️";
    aviso = " — *renova logo!*";
  }
  const emissor = r.emissor ? ` • ${r.emissor}` : "";
  const invalido = r.autorizado ? "" : ` • ⚠️ certificado não confiável (${r.erroAuth || "erro"})`;
  return `${icone} *${r.host}* — válido até ${data} (${r.dias} dia${r.dias === 1 ? "" : "s"})${aviso}${emissor}${invalido}`;
}
