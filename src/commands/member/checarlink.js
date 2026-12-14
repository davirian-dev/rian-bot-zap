import { PREFIX } from "../../config.js";

// !checarlink — checa se um link foi marcado como malicioso/suspeito
// pelos motores do VirusTotal. Precisa de VIRUSTOTAL_API_KEY no .env;
// sem a chave, responde que a checagem ainda não foi ativada.

const cache = new Map(); // url -> { texto, expira }
const CACHE_MS = 6 * 60 * 60 * 1000;
const chamadas = []; // timestamps das chamadas à API (limite público: 4/min)

function normalizarUrl(entrada) {
  let texto = (entrada || "").trim().split(/\s+/)[0] || "";
  if (!texto) return null;
  if (!/^https?:\/\//i.test(texto)) texto = `https://${texto}`;
  let url;
  try {
    url = new URL(texto);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(url.protocol)) return null;
  if (!url.hostname.includes(".")) return null;
  return url;
}

function encodeUrlId(url) {
  // id do VirusTotal: base64url da URL, sem padding
  return Buffer.from(url, "utf8").toString("base64url");
}

function podeChamar() {
  const agora = Date.now();
  while (chamadas.length && agora - chamadas[0] > 60000) chamadas.shift();
  return chamadas.length < 4;
}

async function vtFetch(caminho, chave, opcoes = {}) {
  chamadas.push(Date.now());
  return fetch(`https://www.virustotal.com/api/v3${caminho}`, {
    ...opcoes,
    headers: { "x-apikey": chave, ...(opcoes.headers || {}) },
    signal: AbortSignal.timeout(15000),
  });
}

function montarResposta({ url, stats, dataAnalise, titulo }) {
  const maliciosos = stats?.malicious || 0;
  const suspeitos = stats?.suspicious || 0;
  const limpos = stats?.harmless || 0;
  const semVeredito = stats?.undetected || 0;
  const total = maliciosos + suspeitos + limpos + semVeredito;

  let veredito;
  if (maliciosos > 0) {
    veredito = `🚨 *Cuidado: ${maliciosos} motor(es) marcaram esse link como malicioso.* Não abre nem baixa nada dele.`;
  } else if (suspeitos > 0) {
    veredito = `⚠️ *Atenção: ${suspeitos} motor(es) marcaram esse link como suspeito.* Melhor não abrir.`;
  } else {
    veredito = `✅ Nenhum dos ${total} motores marcou esse link. (Não é garantia absoluta — confere sempre se o domínio é o oficial.)`;
  }

  const data = dataAnalise
    ? new Date(dataAnalise * 1000).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })
    : null;

  return (
    `🔎 *Checagem de link*\n` +
    `🌐 Domínio: ${url.hostname}\n` +
    (titulo ? `🏷️ ${titulo}\n` : "") +
    `${veredito}\n` +
    `📊 Malicioso: ${maliciosos} • Suspeito: ${suspeitos} • Limpo: ${limpos} • Sem veredito: ${semVeredito}\n` +
    (data ? `🕐 Última análise: ${data}\n` : "") +
    `📄 Relatório: https://www.virustotal.com/gui/url/${encodeUrlId(url.href)}`
  );
}

export const _test = { normalizarUrl, encodeUrlId, montarResposta };

export default {
  name: "checarlink",
  description: "Checa se um link é malicioso/suspeito (VirusTotal)",
  commands: ["checarlink", "linkseguro"],
  usage: `${PREFIX}checarlink exemplo.com`,
  handle: async ({ fullArgs, sendReply }) => {
    const url = normalizarUrl(fullArgs);
    if (!url) {
      return sendReply(
        `🔎 Usa: *${PREFIX}checarlink link*\nEx.: *${PREFIX}checarlink exemplo.com/pagina*\nEu confiro se algum motor de segurança marcou o link como malicioso ou suspeito.`
      );
    }

    const chave = process.env.VIRUSTOTAL_API_KEY;
    if (!chave) {
      return sendReply(
        "🔎 A checagem de links ainda não foi ativada por aqui. Assim que o dono ligar, é só mandar o link de novo que eu confiro na hora."
      );
    }

    const emCache = cache.get(url.href);
    if (emCache && emCache.expira > Date.now()) return sendReply(emCache.texto);

    if (!podeChamar()) {
      return sendReply("🔎 Muitas checagens seguidas agora — espera um minutinho e tenta de novo.");
    }

    try {
      const id = encodeUrlId(url.href);
      let r = await vtFetch(`/urls/${id}`, chave);

      if (r.status === 404) {
        // URL nunca analisada: envia pra análise e aguarda um pouco
        if (!podeChamar()) {
          return sendReply("🔎 Muitas checagens seguidas agora — espera um minutinho e tenta de novo.");
        }
        r = await vtFetch("/urls", chave, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ url: url.href }).toString(),
        });
        if (r.status === 401 || r.status === 403) throw new Error("chave");
        if (r.status === 429) throw new Error("limite");
        if (!r.ok) throw new Error(String(r.status));
        const envio = await r.json();
        const analiseId = envio?.data?.id;
        if (!analiseId) throw new Error("sem-analise");

        for (let tentativa = 0; tentativa < 4; tentativa++) {
          await new Promise((resolve) => setTimeout(resolve, 5000));
          if (!podeChamar()) break;
          const ra = await vtFetch(`/analyses/${analiseId}`, chave);
          if (!ra.ok) continue;
          const analise = await ra.json();
          const attrs = analise?.data?.attributes || {};
          if (attrs.status === "completed") {
            const texto = montarResposta({ url, stats: attrs.stats, dataAnalise: attrs.date });
            cache.set(url.href, { texto, expira: Date.now() + CACHE_MS });
            return sendReply(texto);
          }
        }
        return sendReply(
          "🔎 Esse link nunca tinha sido analisado — enviei pra análise agora. Tenta de novo em 1 minuto que eu te passo o resultado."
        );
      }

      if (r.status === 401 || r.status === 403) throw new Error("chave");
      if (r.status === 429) throw new Error("limite");
      if (!r.ok) throw new Error(String(r.status));

      const dados = await r.json();
      const attrs = dados?.data?.attributes || {};
      const texto = montarResposta({
        url,
        stats: attrs.last_analysis_stats,
        dataAnalise: attrs.last_analysis_date,
        titulo: attrs.title,
      });
      cache.set(url.href, { texto, expira: Date.now() + CACHE_MS });
      return sendReply(texto);
    } catch (e) {
      if (e?.message === "chave") {
        return sendReply("🔎 A checagem de links está com problema de configuração. Avisa o dono do bot, por favor.");
      }
      if (e?.message === "limite") {
        return sendReply("🔎 Limite de checagens atingido agora — espera um minutinho e tenta de novo.");
      }
      return sendReply("🔎 Não consegui checar esse link agora. Tenta de novo em alguns minutos.");
    }
  },
};
