import { PREFIX } from "../../../config.js";
import { getPrefix } from "../../../utils/database.js";
import { translateToPt } from "../../../utils/translatePt.js";

// !jogo — ficha do jogo via RAWG (capa, nota, tempo pra zerar,
// plataformas). Precisa de RAWG_API_KEY no .env (chave gratuita em
// rawg.io/apidocs); sem a chave, responde como ativar, sem inventar dado.

const UA = "ClubCasalzaumBot/1.0 (WhatsApp community bot)";
const cache = new Map(); // busca normalizada -> { texto, imagem, expira }
const CACHE_MS = 6 * 60 * 60 * 1000;

function normalizar(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function escolherJogo(resultados, busca) {
  const lista = Array.isArray(resultados) ? resultados : [];
  if (!lista.length) return null;
  const q = normalizar(busca);
  return (
    lista.find((j) => normalizar(j.name) === q) ||
    lista.find((j) => normalizar(j.name).startsWith(q)) ||
    lista[0]
  );
}

function formatarData(iso) {
  if (!iso) return null;
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export function montarTextoJogo(jogo, descricaoPt) {
  const plataformas = (jogo.platforms || [])
    .map((p) => p?.platform?.name)
    .filter(Boolean)
    .slice(0, 8)
    .join(", ");
  const generos = (jogo.genres || []).map((g) => g.name).filter(Boolean).join(", ");
  const lancamento = formatarData(jogo.released);
  const descricao = String(descricaoPt || jogo.description_raw || "").trim();

  return (
    `🎮 *${jogo.name}*\n` +
    (jogo.metacritic ? `⭐ Metacritic ${jogo.metacritic}\n` : "") +
    (jogo.rating ? `🌟 Nota RAWG ${Number(jogo.rating).toFixed(1)}/5${jogo.ratings_count ? ` (${jogo.ratings_count.toLocaleString("pt-BR")} avaliações)` : ""}\n` : "") +
    (jogo.playtime ? `⏱️ Tempo médio pra zerar: ~${jogo.playtime}h\n` : "") +
    (lancamento ? `📅 Lançamento: ${lancamento}\n` : "") +
    (plataformas ? `🕹️ Plataformas: ${plataformas}\n` : "") +
    (generos ? `🏷️ Gêneros: ${generos}\n` : "") +
    (descricao ? `\n📖 ${descricao.slice(0, 350)}${descricao.length > 350 ? "…" : ""}\n` : "") +
    `\n🔗 https://rawg.io/games/${jogo.slug || jogo.id}`
  );
}

async function rawgFetch(caminho, chave) {
  const separador = caminho.includes("?") ? "&" : "?";
  const r = await fetch(`https://api.rawg.io/api${caminho}${separador}key=${encodeURIComponent(chave)}`, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (r.status === 401 || r.status === 403) throw new Error("chave");
  if (r.status === 429) throw new Error("limite");
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export const _test = { escolherJogo, montarTextoJogo, normalizar };

export default {
  name: "jogo",
  module: "gamer",
  description: "Ficha do jogo: capa, nota, tempo pra zerar e plataformas (RAWG)",
  commands: ["jogo", "gameinfo"],
  usage: `${PREFIX}jogo elden ring`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, remoteJid, sendReply, sendImageFromURL }) => {
    const p = getPrefix(remoteJid);
    const busca = String(fullArgs || "").trim();
    if (!busca) {
      return sendReply(
        `🎮 Usa: *${p}jogo nome do jogo*\nEx.: *${p}jogo elden ring*\nEu trago capa, nota, tempo pra zerar e plataformas.`
      );
    }

    const chave = process.env.RAWG_API_KEY;
    if (!chave) {
      return sendReply(
        `🎮 A ficha de jogos ainda não foi ativada por aqui.\n` +
          `Dono: pega a chave gratuita em *rawg.io/apidocs* e coloca *RAWG_API_KEY* no .env do bot — aí é só mandar *${p}jogo ${busca}* de novo.`
      );
    }

    const chaveCache = normalizar(busca);
    const emCache = cache.get(chaveCache);
    if (emCache && emCache.expira > Date.now()) {
      if (emCache.imagem && sendImageFromURL) {
        try {
          return await sendImageFromURL(emCache.imagem, emCache.texto);
        } catch {
          // Capa falhou: manda só o texto.
        }
      }
      return sendReply(emCache.texto);
    }

    try {
      const buscaDados = await rawgFetch(
        `/games?search=${encodeURIComponent(busca)}&page_size=5`,
        chave
      );
      const escolhido = escolherJogo(buscaDados?.results, busca);
      if (!escolhido) {
        return sendReply(`🎮 Nenhum jogo encontrado pra *${busca}*. Confere o nome e tenta de novo.`);
      }

      let detalhe = escolhido;
      try {
        detalhe = await rawgFetch(`/games/${escolhido.id}`, chave);
      } catch (e) {
        if (e?.message === "chave" || e?.message === "limite") throw e;
        // Sem detalhe, a ficha sai com os dados da busca mesmo.
      }

      let descricaoPt = "";
      const descricaoOriginal = String(detalhe.description_raw || "").trim();
      if (descricaoOriginal) {
        try {
          descricaoPt = await translateToPt(descricaoOriginal.slice(0, 350));
        } catch {
          descricaoPt = "";
        }
      }

      const texto = montarTextoJogo(detalhe, descricaoPt);
      const imagem = detalhe.background_image || escolhido.background_image || null;
      cache.set(chaveCache, { texto, imagem, expira: Date.now() + CACHE_MS });

      if (imagem && sendImageFromURL) {
        try {
          return await sendImageFromURL(imagem, texto);
        } catch {
          // Capa falhou: manda só o texto.
        }
      }
      return sendReply(texto);
    } catch (e) {
      if (e?.message === "chave") {
        return sendReply("🎮 A ficha de jogos está com problema de configuração (chave RAWG). Avisa o dono do bot, por favor.");
      }
      if (e?.message === "limite") {
        return sendReply("🎮 Limite de buscas atingido agora — espera um minutinho e tenta de novo.");
      }
      return sendReply("🎮 Não consegui buscar esse jogo agora. Tenta de novo em alguns minutos.");
    }
  },
};
