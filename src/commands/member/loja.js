import { PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import {
  adicionarAoCarrinho,
  checkoutCarrinho,
  formatarReais,
  listarProdutos,
  produtoPorNumero,
  removerDoCarrinho,
  verCarrinho,
} from "../../services/dinheiroService.js";
import { enviarCobrancaPix } from "../../services/dinheiroMensagens.js";
import { MSG_PIX_NAO_ATIVADO } from "../../services/mercadoPagoPix.js";

// Loja genérica no WhatsApp (qualquer projeto: Club, gamer, futebol,
// aluguel/demo). Catálogo tocável (lista single_select) com fallback
// texto; produto com preço/foto/descrição; carrinho por usuário;
// checkout Pix com liberação automática só após pagamento confirmado.
// Cadastro de produto é do admin: !produto add (ver menuadmin).
// Sem MERCADOPAGO_ACCESS_TOKEN, navega normal e o checkout explica a
// ativação — nunca inventa pagamento.

function textoCatalogo(produtos, p) {
  if (!produtos.length) {
    return (
      `🛍️ *LOJA*\n\nNenhum produto cadastrado ainda.\n\n` +
      `_Admin cadastra com:_ *${p}produto add Nome | 49,90 | descrição | digital | entrega*`
    );
  }
  const linhas = produtos
    .map(
      (prod, i) =>
        `*${i + 1}. ${prod.nome}* — ${formatarReais(prod.preco)}` +
        (prod.estoque != null ? ` _(${prod.estoque} em estoque)_` : "") +
        (prod.descricao ? `\n   ${prod.descricao}` : ""),
    )
    .join("\n\n");
  return (
    `🛍️ *LOJA — CATÁLOGO*\n\n${linhas}\n\n` +
    `👀 Ver produto: *${p}loja ver N* • 🛒 Adicionar: *${p}loja add N*\n` +
    `🧺 Carrinho: *${p}carrinho* • 💳 Fechar: *${p}loja finalizar*`
  );
}

function payloadCatalogo(produtos, p) {
  return {
    title: "🛍️ Loja",
    text: "Toca num produto pra ver detalhes, ou usa os atalhos abaixo.",
    footer: `Carrinho: ${p}carrinho • Fechar compra: ${p}loja finalizar`,
    buttonText: "🛍️ Ver produtos",
    sections: [
      {
        title: "Produtos",
        rows: produtos.slice(0, 10).map((prod, i) => ({
          title: `${i + 1}. ${prod.nome}`.slice(0, 24),
          description: `${formatarReais(prod.preco)}${prod.descricao ? ` — ${prod.descricao}` : ""}`.slice(0, 72),
          rowId: `${p}loja ver ${i + 1}`,
        })),
      },
      {
        title: "Sua compra",
        rows: [
          { title: "🧺 Meu carrinho", description: "Itens e total", rowId: `${p}carrinho` },
          { title: "💳 Finalizar (Pix)", description: "Gera a cobrança do carrinho", rowId: `${p}loja finalizar` },
        ],
      },
    ],
  };
}

export default {
  name: "loja",
  description: "Loja no WhatsApp: catálogo, carrinho e checkout Pix",
  commands: ["loja", "comprar", "assinatura"],
  usage: `${PREFIX}loja [ver N | add N | finalizar]`,
  handle: async (props) => {
    const {
      args,
      commandName,
      remoteJid,
      userLid,
      userJid,
      pushName,
      sendReply,
      sendList,
      sendImageFromURL,
      sendImageFromBuffer,
    } = props;
    const p = getPrefix(remoteJid);
    const userId = userLid || remoteJid;
    // !comprar N = atalho pra adicionar ao carrinho
    let sub = (args[0] || "").toLowerCase();
    if (commandName === "comprar" && /^\d+$/.test(sub)) {
      args.unshift("add");
      sub = "add";
    }

    if (sub === "ver" || sub === "detalhe") {
      const numero = args[1];
      const produto = produtoPorNumero(numero);
      if (!produto) return sendReply(`⚠️ Produto não encontrado. Vê o catálogo: *${p}loja*`);
      const texto =
        `🛍️ *${produto.nome}*\n💰 ${formatarReais(produto.preco)}` +
        (produto.estoque != null ? ` • ${produto.estoque} em estoque` : "") +
        (produto.descricao ? `\n\n${produto.descricao}` : "") +
        `\n\n🛒 Adicionar: *${p}loja add ${numero}* • Catálogo: *${p}loja*`;
      if (produto.fotoUrl && typeof sendImageFromURL === "function") {
        try {
          return await sendImageFromURL(produto.fotoUrl, texto);
        } catch {
          // foto falhou: texto abaixo
        }
      }
      return sendReply(texto);
    }

    if (sub === "add" || sub === "adicionar") {
      const resultado = adicionarAoCarrinho(userId, args[1], args[2]);
      if (!resultado.ok) {
        return sendReply(
          resultado.motivo === "estoque"
            ? `⚠️ *${resultado.produto.nome}* está sem estoque suficiente.`
            : `⚠️ Usa: *${p}loja add N* (número do catálogo em *${p}loja*)`,
        );
      }
      return sendReply(
        `🛒 *${resultado.produto.nome}* no carrinho!\n` +
          `🧺 Total: *${formatarReais(resultado.carrinho.total)}* (${resultado.carrinho.itens.length} item(ns))\n` +
          `Fechar: *${p}loja finalizar* • Continuar: *${p}loja*`,
      );
    }

    if (sub === "remover" || sub === "rm") {
      const resultado = removerDoCarrinho(userId, args[1]);
      if (!resultado.ok) return sendReply(`⚠️ Usa: *${p}loja remover N*`);
      return sendReply(
        `🗑️ *${resultado.produto.nome}* fora do carrinho. Total: *${formatarReais(resultado.carrinho.total)}*`,
      );
    }

    if (sub === "finalizar" || sub === "checkout" || sub === "fechar") {
      const carrinho = verCarrinho(userId);
      if (!carrinho.itens.length) {
        return sendReply(`🧺 Carrinho vazio. Escolhe algo no catálogo: *${p}loja*`);
      }
      let resultado;
      try {
        resultado = await checkoutCarrinho({ userId, userJid, nome: pushName });
      } catch (err) {
        return sendReply(`❌ Não consegui gerar a cobrança Pix agora: ${err.message}\nTeu carrinho ficou salvo — tenta de novo em instantes.`);
      }
      if (!resultado.ok && resultado.motivo === "pix_nao_ativado") {
        return sendReply(
          `🧺 Teu carrinho soma *${formatarReais(carrinho.total)}* e ficou salvo.\n\n${MSG_PIX_NAO_ATIVADO}`,
        );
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

    if (sub === "ajuda" || sub === "help") {
      return sendReply(
        `🛍️ *Como comprar*\n\n` +
          `1️⃣ *${p}loja* — catálogo\n2️⃣ *${p}loja add N* — põe no carrinho\n` +
          `3️⃣ *${p}carrinho* — confere o total\n4️⃣ *${p}loja finalizar* — gera o Pix\n` +
          `5️⃣ Pagou, liberou automático. Status: *${p}pagamento*`,
      );
    }

    // Catálogo: lista tocável com fallback texto.
    const produtos = listarProdutos();
    if (produtos.length && typeof sendList === "function") {
      try {
        await sendList(payloadCatalogo(produtos, p));
        return;
      } catch {
        // lista falhou no aparelho: texto abaixo
      }
    }
    return sendReply(textoCatalogo(produtos, p));
  },
};
