import { PREFIX } from "../../../config.js";
import { getPrefix } from "../../../utils/database.js";
import {
  getCheapSharkBestPrice,
  getEpicFreeGames,
  getUsdBrl,
  formatBrl,
} from "../../../utils/gamerDeals.js";
import {
  MAX_JOGOS_WISHLIST,
  adicionarJogoWishlist,
  listarWishlist,
  normalizarTitulo,
  removerJogoWishlist,
} from "../../../services/wishlistService.js";

// !wishlist — lista de desejos gamer: cadastra o jogo e o bot avisa no
// PV quando o preço cair abaixo do registrado ou ficar grátis na Epic
// (checagem 11h e 19h, CheapShark + Epic, sem chave).

function formatarPreco(preco, usd) {
  if (preco == null) return "preço a confirmar na próxima checagem";
  if (preco === 0) return "🆓 grátis";
  const brl = usd ? ` (~${formatBrl(preco * usd)})` : "";
  return `US$ ${Number(preco).toFixed(2)}${brl}`;
}

export default {
  name: "wishlist",
  module: "gamer",
  description: "Lista de desejos: aviso no PV quando o jogo baixar de preço ou ficar grátis",
  commands: ["wishlist", "listadedesejos"],
  usage: `${PREFIX}wishlist add elden ring | ${PREFIX}wishlist | ${PREFIX}wishlist remove 1`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, fullArgs, remoteJid, userLid, pushName, sendReply, sendSuccessReply }) => {
    const p = getPrefix(remoteJid);
    const userId = String(userLid || "").replace(/\D/g, "");
    const userJid = String(userLid || "").includes("@")
      ? String(userLid)
      : `${userId}@s.whatsapp.net`;
    const sub = String(args[0] || "").toLowerCase();

    if (sub === "add" || sub === "adicionar") {
      const titulo = String(fullArgs || "").replace(/^(add|adicionar)\s+/i, "").trim();
      if (!titulo) {
        return sendReply(`🎮 Usa: *${p}wishlist add nome do jogo*\nEx.: *${p}wishlist add elden ring*`);
      }

      const atual = listarWishlist(userId);
      if (atual?.jogos?.some((j) => normalizarTitulo(j.titulo) === normalizarTitulo(titulo))) {
        return sendReply(`🎮 *${titulo}* já está na tua wishlist. Lista: *${p}wishlist*`);
      }
      if ((atual?.jogos?.length || 0) >= MAX_JOGOS_WISHLIST) {
        return sendReply(
          `🎮 Tua wishlist já tem ${MAX_JOGOS_WISHLIST} jogos (limite por pessoa). Remove um com *${p}wishlist remove <nº>* pra adicionar outro.`
        );
      }

      const [oferta, epic, usd] = await Promise.all([
        getCheapSharkBestPrice(titulo).catch(() => null),
        getEpicFreeGames().catch(() => ({ current: [] })),
        getUsdBrl().catch(() => null),
      ]);
      const gratisEpic = (epic.current || []).find(
        (g) => normalizarTitulo(g.title) === normalizarTitulo(titulo)
      );
      const tituloFinal = oferta?.title || gratisEpic?.title || titulo;
      const preco = gratisEpic ? 0 : oferta?.salePrice ?? null;

      const resultado = adicionarJogoWishlist(
        userId,
        { userJid, nome: pushName || "" },
        { titulo: tituloFinal, preco, loja: oferta?.store, url: gratisEpic?.url || oferta?.url }
      );
      if (!resultado.ok) {
        return sendReply(
          resultado.motivo === "teto"
            ? `🎮 Tua wishlist já tem ${MAX_JOGOS_WISHLIST} jogos (limite por pessoa).`
            : `🎮 *${tituloFinal}* já está na tua wishlist.`
        );
      }

      return sendSuccessReply(
        `🎮 *${tituloFinal}* entrou na tua wishlist (${resultado.total}/${MAX_JOGOS_WISHLIST})!\n` +
          `💰 Preço registrado: ${formatarPreco(preco, usd)}${oferta?.store && !gratisEpic ? ` na ${oferta.store}` : ""}\n` +
          (gratisEpic
            ? `🎁 E ele está GRÁTIS na Epic agora: ${gratisEpic.url}\n`
            : `🔔 Te aviso no PV se baixar desse preço ou ficar grátis (checagem 11h e 19h).\n`) +
          `Lista: *${p}wishlist* • Remover: *${p}wishlist remove ${resultado.total}*`
      );
    }

    if (sub === "remove" || sub === "remover" || sub === "excluir") {
      const alvo = String(fullArgs || "").replace(/^(remove|remover|excluir)\s+/i, "").trim();
      if (!alvo) {
        return sendReply(`🎮 Usa: *${p}wishlist remove <nº ou nome>*\nEx.: *${p}wishlist remove 1* (nº da lista em *${p}wishlist*)`);
      }
      const removido = removerJogoWishlist(userId, alvo);
      if (!removido) {
        return sendReply(`🎮 Não achei *${alvo}* na tua wishlist. Vê a lista com *${p}wishlist*.`);
      }
      return sendSuccessReply(`🎮 *${removido.titulo}* saiu da tua wishlist. Não aviso mais dele.`);
    }

    // Sem subcomando (ou "lista"): mostra a wishlist da pessoa.
    const cadastro = listarWishlist(userId);
    if (!cadastro?.jogos?.length) {
      return sendReply(
        `🎮 *TUA WISHLIST GAMER*\n\nAinda vazia. Cadastra um jogo e eu te aviso no PV quando baixar de preço ou ficar grátis:\n` +
          `*${p}wishlist add elden ring*\n\nLimite de ${MAX_JOGOS_WISHLIST} jogos por pessoa, checagem 11h e 19h.`
      );
    }
    const usd = await getUsdBrl().catch(() => null);
    const linhas = cadastro.jogos.map(
      (j, i) => `${i + 1}. *${j.titulo}* — ${formatarPreco(j.precoRegistrado, usd)}`
    );
    return sendReply(
      `🎮 *TUA WISHLIST GAMER* (${cadastro.jogos.length}/${MAX_JOGOS_WISHLIST})\n\n` +
        linhas.join("\n") +
        `\n\n🔔 Aviso no PV se baixar do preço registrado ou ficar grátis (11h e 19h).` +
        (cadastro.ativo === false
          ? `\n⚠️ Avisos desativados por erros de envio — adiciona um jogo de novo pra reativar.`
          : "") +
        `\nAdicionar: *${p}wishlist add <jogo>* • Remover: *${p}wishlist remove <nº>*`
    );
  },
};
