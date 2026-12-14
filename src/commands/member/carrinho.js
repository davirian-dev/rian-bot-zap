import { PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import {
  checkoutCarrinho,
  formatarReais,
  limparCarrinho,
  verCarrinho,
} from "../../services/dinheiroService.js";
import { enviarCobrancaPix } from "../../services/dinheiroMensagens.js";
import { MSG_PIX_NAO_ATIVADO } from "../../services/mercadoPagoPix.js";

export default {
  name: "carrinho",
  description: "Seu carrinho da loja: itens, total e finalizar no Pix",
  commands: ["carrinho", "meucarrinho"],
  usage: `${PREFIX}carrinho [finalizar|limpar]`,
  handle: async ({ args, remoteJid, userLid, userJid, pushName, sendReply, sendImageFromBuffer }) => {
    const p = getPrefix(remoteJid);
    const userId = userLid || remoteJid;
    const sub = (args[0] || "").toLowerCase();

    if (sub === "limpar" || sub === "esvaziar") {
      limparCarrinho(userId);
      return sendReply(`🧺 Carrinho esvaziado. Catálogo: *${p}loja*`);
    }

    if (sub === "finalizar" || sub === "checkout" || sub === "fechar") {
      const carrinho = verCarrinho(userId);
      if (!carrinho.itens.length) return sendReply(`🧺 Carrinho vazio. Catálogo: *${p}loja*`);
      let resultado;
      try {
        resultado = await checkoutCarrinho({ userId, userJid, nome: pushName });
      } catch (err) {
        return sendReply(`❌ Não consegui gerar a cobrança Pix agora: ${err.message}\nTeu carrinho ficou salvo.`);
      }
      if (!resultado.ok && resultado.motivo === "pix_nao_ativado") {
        return sendReply(`🧺 Total *${formatarReais(carrinho.total)}* — carrinho salvo.\n\n${MSG_PIX_NAO_ATIVADO}`);
      }
      if (!resultado.ok) return sendReply(`⚠️ Não deu pra fechar: ${resultado.motivo}`);
      return enviarCobrancaPix({
        pedido: resultado.pedido,
        cobranca: resultado.cobranca,
        prefixo: p,
        sendReply,
        sendImageFromBuffer,
      });
    }

    const carrinho = verCarrinho(userId);
    if (!carrinho.itens.length) {
      return sendReply(`🧺 Carrinho vazio.\n\nCatálogo: *${p}loja* • Adicionar: *${p}loja add N*`);
    }
    const linhas = carrinho.itens
      .map((i) => `• ${i.qtd}x *${i.produto.nome}* — ${formatarReais(i.subtotal)}`)
      .join("\n");
    return sendReply(
      `🧺 *SEU CARRINHO*\n\n${linhas}\n\n💰 Total: *${formatarReais(carrinho.total)}*\n\n` +
        `💳 Fechar no Pix: *${p}carrinho finalizar*\n` +
        `🗑️ Tirar item: *${p}loja remover N* • Esvaziar: *${p}carrinho limpar*`,
    );
  },
};
