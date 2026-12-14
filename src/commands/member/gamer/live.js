import { PREFIX } from "../../../config.js";
import { getPrefix } from "../../../utils/database.js";

// !live — o canal da Twitch está ao vivo? Precisa de TWITCH_CLIENT_ID +
// TWITCH_CLIENT_SECRET no .env (app em dev.twitch.tv/console, exige 2FA
// na conta). Sem as chaves, responde como ativar, sem inventar dado.
// OAuth client credentials com token em cache até perto de expirar.

const UA = "ClubCasalzaumBot/1.0 (WhatsApp community bot)";
const cache = new Map(); // canal -> { texto, imagem, expira }
const CACHE_MS = 2 * 60 * 1000;
let tokenCache = { valor: null, expira: 0 };

export function normalizarCanal(entrada) {
  let texto = String(entrada || "").trim().split(/\s+/)[0] || "";
  texto = texto.replace(/^@/, "");
  texto = texto.replace(/^https?:\/\/(www\.)?twitch\.tv\//i, "");
  texto = texto.split(/[/?#]/)[0].toLowerCase();
  return /^[a-z0-9_]{3,25}$/.test(texto) ? texto : null;
}

export function formatarDuracao(desdeIso, agora = Date.now()) {
  const ms = agora - new Date(desdeIso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return null;
  const minutos = Math.floor(ms / 60000);
  const horas = Math.floor(minutos / 60);
  if (horas >= 1) return `${horas}h${String(minutos % 60).padStart(2, "0")}min`;
  return `${minutos}min`;
}

export function montarTextoLive({ usuario, stream, agora }) {
  const nome = usuario.display_name || usuario.login;
  const link = `https://twitch.tv/${usuario.login}`;
  if (!stream) {
    return (
      `📺 *${nome}* está *offline* agora.\n` +
      (usuario.description ? `📝 ${String(usuario.description).slice(0, 200)}\n` : "") +
      `🔗 ${link}`
    );
  }
  const duracao = formatarDuracao(stream.started_at, agora);
  return (
    `🔴 *${nome} AO VIVO na Twitch!*\n` +
    (stream.game_name ? `🎮 Jogando: *${stream.game_name}*\n` : "") +
    (stream.title ? `🏷️ ${stream.title}\n` : "") +
    `👥 ${(stream.viewer_count || 0).toLocaleString("pt-BR")} espectadores` +
    (duracao ? ` • no ar há ${duracao}` : "") +
    `\n🔗 ${link}`
  );
}

export async function obterToken(fetchImpl = fetch) {
  if (tokenCache.valor && tokenCache.expira > Date.now()) return tokenCache.valor;
  const corpo = new URLSearchParams({
    client_id: process.env.TWITCH_CLIENT_ID || "",
    client_secret: process.env.TWITCH_CLIENT_SECRET || "",
    grant_type: "client_credentials",
  });
  const r = await fetchImpl("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" },
    body: corpo.toString(),
    signal: AbortSignal.timeout(15000),
  });
  if (r.status === 400 || r.status === 401 || r.status === 403) throw new Error("chave");
  if (r.status === 429) throw new Error("limite");
  if (!r.ok) throw new Error(String(r.status));
  const dados = await r.json();
  if (!dados?.access_token) throw new Error("sem-token");
  const validadeMs = Math.max(60, (Number(dados.expires_in) || 3600) - 60) * 1000;
  tokenCache = { valor: dados.access_token, expira: Date.now() + validadeMs };
  return tokenCache.valor;
}

async function helixFetch(caminho, token, fetchImpl = fetch) {
  const r = await fetchImpl(`https://api.twitch.tv/helix${caminho}`, {
    headers: {
      "User-Agent": UA,
      "Client-Id": process.env.TWITCH_CLIENT_ID || "",
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(15000),
  });
  if (r.status === 401 || r.status === 403) {
    tokenCache = { valor: null, expira: 0 };
    throw new Error("chave");
  }
  if (r.status === 429) throw new Error("limite");
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

// Retorna { usuario, stream } ou null se o canal não existe.
export async function buscarLive(canal, fetchImpl = fetch) {
  const token = await obterToken(fetchImpl);
  const usuarios = await helixFetch(`/users?login=${encodeURIComponent(canal)}`, token, fetchImpl);
  const usuario = usuarios?.data?.[0];
  if (!usuario) return null;
  const streams = await helixFetch(
    `/streams?user_id=${encodeURIComponent(usuario.id)}`,
    token,
    fetchImpl
  );
  return { usuario, stream: streams?.data?.[0] || null };
}

export const _test = { normalizarCanal, formatarDuracao, montarTextoLive, buscarLive, obterToken };

export default {
  name: "live",
  module: "gamer",
  description: "Vê se um canal da Twitch está ao vivo (jogo, espectadores, título)",
  commands: ["live", "twitch"],
  usage: `${PREFIX}live nome-do-canal`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, remoteJid, sendReply, sendImageFromURL }) => {
    const p = getPrefix(remoteJid);
    const canal = normalizarCanal(fullArgs);
    if (!canal) {
      return sendReply(
        `📺 Usa: *${p}live canal*\nEx.: *${p}live gaules*\nEu confiro se o canal está ao vivo na Twitch, o que está jogando e quantos estão assistindo.`
      );
    }

    if (!process.env.TWITCH_CLIENT_ID || !process.env.TWITCH_CLIENT_SECRET) {
      return sendReply(
        `📺 A consulta de lives ainda não foi ativada por aqui.\n` +
          `Dono: cria o app em *dev.twitch.tv/console* (exige 2FA na conta Twitch) e coloca *TWITCH_CLIENT_ID* + *TWITCH_CLIENT_SECRET* no .env do bot — aí é só mandar *${p}live ${canal}* de novo.`
      );
    }

    const emCache = cache.get(canal);
    if (emCache && emCache.expira > Date.now()) {
      if (emCache.imagem && sendImageFromURL) {
        try {
          return await sendImageFromURL(emCache.imagem, emCache.texto);
        } catch {
          // Thumbnail falhou: manda só o texto.
        }
      }
      return sendReply(emCache.texto);
    }

    try {
      const resultado = await buscarLive(canal);
      if (!resultado) {
        return sendReply(`📺 Canal *${canal}* não encontrado na Twitch. Confere o nome (é o login do canal, ex.: *${p}live gaules*).`);
      }
      const texto = montarTextoLive(resultado);
      const imagem = resultado.stream?.thumbnail_url
        ? resultado.stream.thumbnail_url.replace("{width}", "640").replace("{height}", "360")
        : null;
      cache.set(canal, { texto, imagem, expira: Date.now() + CACHE_MS });

      if (imagem && sendImageFromURL) {
        try {
          return await sendImageFromURL(imagem, texto);
        } catch {
          // Thumbnail falhou: manda só o texto.
        }
      }
      return sendReply(texto);
    } catch (e) {
      if (e?.message === "chave") {
        return sendReply("📺 A consulta de lives está com problema de configuração (chaves Twitch). Avisa o dono do bot, por favor.");
      }
      if (e?.message === "limite") {
        return sendReply("📺 Limite de consultas atingido agora — espera um minutinho e tenta de novo.");
      }
      return sendReply("📺 Não consegui consultar a Twitch agora. Tenta de novo em alguns minutos.");
    }
  },
};
