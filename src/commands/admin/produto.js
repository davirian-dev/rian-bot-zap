import { PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import {
  adicionarProduto,
  formatarReais,
  listarProdutos,
  parsePreco,
  removerProduto,
} from "../../services/dinheiroService.js";

// Cadastro de produto da loja (admin). Evolução do !loja: o membro
// navega/compra em !loja, o admin cadastra aqui. Produto digital
// entrega automático após Pix confirmado (texto/link cadastrado);
// manual avisa o dono pra entregar. A entrega digital nunca aparece
// no catálogo — fica só em database/dinheiro.json (fora do Git).
const AJUDA = (p) =>
  `🛍️ *PRODUTOS DA LOJA (admin)*\n\n` +
  `• *${p}produto add Nome | 49,90 | descrição | digital | texto/link da entrega*\n` +
  `• *${p}produto add Nome | 49,90 | descrição | manual*\n` +
  `• Foto (opcional): põe a URL no fim — *... | https://foto.jpg*\n` +
  `• Estoque (opcional): *... | estoque:10*\n` +
  `• *${p}produto listar* — catálogo com número\n` +
  `• *${p}produto remover N* — desativa o produto N\n\n` +
  `_Exemplo:_ *${p}produto add E-book X | 47,00 | Guia completo em PDF | digital | https://link-do-pdf*`;

export default {
  name: "produto",
  description: "Cadastra/remove produtos da loja (digital ou manual)",
  commands: ["produto", "produtos"],
  usage: `${PREFIX}produto <add Nome | preço | descrição | digital/manual | entrega | listar | remover N>`,
  handle: async ({ args, fullArgs, remoteJid, sendReply }) => {
    const p = getPrefix(remoteJid);
    const sub = (args[0] || "listar").toLowerCase();

    if (sub === "add" || sub === "adicionar") {
      const resto = (fullArgs || "").replace(/^\S+\s*/, "").trim();
      const partes = resto.split("|").map((s) => s.trim()).filter(Boolean);
      if (partes.length < 2) return sendReply(AJUDA(p));
      const [nome, precoTexto, descricao = "", ...extras] = partes;
      if (!parsePreco(precoTexto)) {
        return sendReply(`⚠️ Preço inválido: "${precoTexto}". Usa tipo *49,90*.`);
      }
      let entregaTipo = "manual";
      let entregaTexto = "";
      let fotoUrl = "";
      let estoque = null;
      for (const extra of extras) {
        const baixo = extra.toLowerCase();
        if (baixo === "digital" || baixo === "manual") entregaTipo = baixo;
        else if (/^https?:\/\/\S+\.(jpe?g|png|webp)(\?\S*)?$/i.test(extra)) fotoUrl = extra;
        else if (/^estoque:\d+$/i.test(extra)) estoque = parseInt(extra.split(":")[1], 10);
        else if (!entregaTexto) entregaTexto = extra;
        else entregaTexto += ` | ${extra}`;
      }
      // Link de entrega digital também é URL — se veio sem foto e o
      // tipo é digital, a URL que sobrou é a entrega, não a foto.
      if (entregaTipo === "digital" && !entregaTexto && fotoUrl) {
        entregaTexto = fotoUrl;
        fotoUrl = "";
      }
      const resultado = adicionarProduto({
        nome,
        preco: precoTexto,
        descricao,
        entregaTipo,
        entregaTexto,
        fotoUrl,
        estoque,
      });
      if (!resultado.ok) {
        return sendReply(
          resultado.motivo === "entrega"
            ? `⚠️ Produto *digital* precisa do texto/link de entrega no fim:\n*${p}produto add Nome | 49,90 | descrição | digital | https://link*`
            : AJUDA(p),
        );
      }
      const prod = resultado.produto;
      return sendReply(
        `✅ Produto *#${resultado.numero}* cadastrado!\n` +
          `🛍️ *${prod.nome}* — ${formatarReais(prod.preco)} • entrega ${prod.entregaTipo}` +
          (prod.estoque != null ? ` • estoque ${prod.estoque}` : "") +
          `\n\nMembro vê em *${p}loja* e compra com *${p}loja add ${resultado.numero}*.`,
      );
    }

    if (sub === "remover" || sub === "del" || sub === "rm") {
      const resultado = removerProduto(args[1]);
      if (!resultado.ok) return sendReply(`⚠️ Usa: *${p}produto remover N* (número de *${p}produto listar*)`);
      return sendReply(`🗑️ Produto desativado: *${resultado.produto.nome}* (pedidos antigos não são afetados).`);
    }

    if (sub === "ajuda" || sub === "help") return sendReply(AJUDA(p));

    const produtos = listarProdutos();
    if (!produtos.length) return sendReply(`🛍️ Nenhum produto ativo.\n\n${AJUDA(p)}`);
    const linhas = produtos
      .map(
        (prod, i) =>
          `${i + 1}. *${prod.nome}* — ${formatarReais(prod.preco)} • ${prod.entregaTipo}` +
          (prod.estoque != null ? ` • estoque ${prod.estoque}` : ""),
      )
      .join("\n");
    return sendReply(`🛍️ *PRODUTOS ATIVOS (${produtos.length})*\n\n${linhas}\n\n${AJUDA(p)}`);
  },
};
