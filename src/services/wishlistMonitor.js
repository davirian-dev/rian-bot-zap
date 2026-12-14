// Monitor da wishlist gamer: checa preços 2x/dia (11h e 19h, Brasília)
// via CheapShark + Epic grátis e avisa no PV só quem cadastrou o jogo,
// quando o preço cair abaixo do registrado ou ficar grátis.
// Claim do slot e de cada aviso em disco ANTES de enviar: restart não
// duplica e o mesmo preço não avisa duas vezes. Teto de avisos/dia por
// pessoa e desativação após erros repetidos ficam no wishlistService.
import {
  getCheapSharkBestPrice,
  getEpicFreeGames,
  getUsdBrl,
  formatBrl,
} from "../utils/gamerDeals.js";
import { infoLog, warningLog } from "../utils/logger.js";
import {
  atualizarPrecoRegistrado,
  listarUsuariosWishlist,
  normalizarTitulo,
  registrarErroWishlist,
  registrarSucessoWishlist,
  reivindicarAvisoWishlist,
  reivindicarSlotWishlist,
} from "./wishlistService.js";

const HORAS_CHECAGEM = [11, 19];
const MAX_AVISOS_TICK = 20;
const PAUSA_ENTRE_AVISOS_MS = 2500;

function horaBR(agora = new Date()) {
  return (
    Number(
      new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Sao_Paulo",
        hour: "numeric",
        hour12: false,
      }).format(agora)
    ) % 24
  );
}

function hojeBR() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function epicGratisPara(titulo, epicAtual) {
  const chave = normalizarTitulo(titulo);
  return (epicAtual || []).find((g) => {
    const tituloEpic = normalizarTitulo(g.title);
    return tituloEpic === chave || tituloEpic.startsWith(chave) || chave.startsWith(tituloEpic);
  });
}

export function montarTextoAviso({ titulo, preco, precoAnterior, loja, url, usd, gratisEpic }) {
  if (gratisEpic) {
    return (
      `🎁 *${titulo} está GRÁTIS na Epic Games!*\n` +
      `Tá na tua wishlist — resgata na tua conta pra ficar pra sempre.\n` +
      `🔗 ${url || "https://store.epicgames.com/pt-BR/free-games"}`
    );
  }
  const brl = usd ? ` (~${formatBrl(preco * usd)})` : "";
  const antes =
    precoAnterior != null && precoAnterior > preco
      ? ` (era US$ ${Number(precoAnterior).toFixed(2)} quando registrei)`
      : "";
  return (
    `📉 *${titulo} baixou de preço!*\n` +
    `💸 Agora US$ ${preco.toFixed(2)}${brl}${loja ? ` na ${loja}` : ""}${antes}\n` +
    (url ? `🔗 ${url}\n` : "") +
    `💱 Valor em R$ aproximado, preço final é o da loja.`
  );
}

/**
 * Roda uma checagem completa. Opções:
 * - dryRun: não envia PV, não reivindica aviso nem atualiza baseline;
 *   só relata o que avisaria (pra teste sem mandar nada pra ninguém).
 * - dbPath: database alternativo (teste).
 * - buscarPreco / buscarEpic / buscarUsd: fontes injetáveis (teste).
 */
export async function checarWishlist(socket, opcoes = {}) {
  const {
    dryRun = false,
    dbPath,
    buscarPreco = getCheapSharkBestPrice,
    buscarEpic = getEpicFreeGames,
    buscarUsd = getUsdBrl,
  } = opcoes;

  const usuarios = listarUsuariosWishlist(dbPath);
  const relatorio = { usuarios: usuarios.length, checados: 0, avisos: [], erros: 0 };
  if (!usuarios.length) return relatorio;

  const [epic, usd] = await Promise.all([
    buscarEpic().catch(() => ({ current: [], upcoming: [] })),
    buscarUsd().catch(() => null),
  ]);

  // Preço por título normalizado: quem cadastrou o mesmo jogo compartilha.
  const precos = new Map();
  let enviados = 0;

  for (const usuario of usuarios) {
    for (const item of usuario.jogos) {
      const chave = normalizarTitulo(item.titulo);
      if (!precos.has(chave)) {
        precos.set(
          chave,
          await buscarPreco(item.titulo).catch(() => null)
        );
        await delay(400); // respeita a CheapShark entre títulos distintos
      }
      const oferta = precos.get(chave);
      const gratisEpic = epicGratisPara(item.titulo, epic.current);
      relatorio.checados += 1;

      const precoAtual = gratisEpic ? 0 : oferta?.salePrice;
      if (precoAtual == null || Number.isNaN(precoAtual)) continue;

      const registrado = item.precoRegistrado;
      if (registrado == null && !gratisEpic) {
        // Cadastrado sem preço (fonte fora do ar no add): primeira
        // checagem só registra o baseline, sem avisar.
        if (!dryRun) {
          atualizarPrecoRegistrado(
            usuario.userId,
            item.titulo,
            precoAtual,
            { loja: oferta?.store, url: oferta?.url },
            dbPath
          );
        }
        continue;
      }

      const caiu = gratisEpic || (registrado != null && precoAtual < registrado);
      if (!caiu) continue;

      const aviso = {
        userId: usuario.userId,
        titulo: item.titulo,
        preco: precoAtual,
        precoAnterior: registrado,
        gratisEpic: Boolean(gratisEpic),
      };
      const texto = montarTextoAviso({
        titulo: item.titulo,
        preco: precoAtual,
        precoAnterior: registrado,
        loja: gratisEpic ? "Epic Games" : oferta?.store,
        url: gratisEpic?.url || oferta?.url,
        usd,
        gratisEpic: Boolean(gratisEpic),
      });

      if (dryRun) {
        relatorio.avisos.push({ ...aviso, texto, dryRun: true });
        continue;
      }
      if (enviados >= MAX_AVISOS_TICK) continue;
      if (!reivindicarAvisoWishlist(usuario.userId, item.titulo, precoAtual, dbPath)) {
        continue; // mesmo preço já avisado ou teto do dia
      }
      try {
        await socket.sendMessage(usuario.userJid, { text: texto });
        enviados += 1;
        registrarSucessoWishlist(usuario.userId, dbPath);
        atualizarPrecoRegistrado(
          usuario.userId,
          item.titulo,
          precoAtual,
          { loja: oferta?.store, url: gratisEpic?.url || oferta?.url, avisou: true },
          dbPath
        );
        relatorio.avisos.push(aviso);
      } catch (error) {
        relatorio.erros += 1;
        registrarErroWishlist(usuario.userId, dbPath);
        warningLog(`[Wishlist] falha ao avisar ${usuario.userId}: ${error.message}`);
      }
      await delay(PAUSA_ENTRE_AVISOS_MS);
    }
  }
  return relatorio;
}

export function iniciarWishlistMonitor(socket) {
  let rodando = false;
  const tick = async () => {
    if (rodando) return;
    const hora = horaBR();
    if (!HORAS_CHECAGEM.includes(hora)) return;
    const slot = `${hojeBR()}:${hora}h`;
    if (!reivindicarSlotWishlist(slot)) return;
    rodando = true;
    try {
      const relatorio = await checarWishlist(socket);
      infoLog(
        `[Wishlist] checagem ${slot}: ${relatorio.checados} jogo(s), ${relatorio.avisos.length} aviso(s), ${relatorio.erros} erro(s)`
      );
    } catch (error) {
      warningLog(`[Wishlist] erro na checagem ${slot}: ${error.message}`);
    } finally {
      rodando = false;
    }
  };
  infoLog("[Wishlist] monitor ativo: checagem de preços 11h e 19h (America/Sao_Paulo), aviso só no PV de quem cadastrou");
  setInterval(() => tick().catch(() => {}), 5 * 60 * 1000);
}
