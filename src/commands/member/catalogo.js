import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { isAdmin } from "../../middlewares/index.js";
import { formatarReais, parsePreco } from "../../services/dinheiroService.js";
import {
  adicionarItemCatalogo,
  configClienteGrupo,
  listarCatalogo,
  removerItemCatalogo,
} from "../../services/clientePlano.js";

// Catálogo do cliente (plano Completo): produtos/serviços que o admin
// cadastra com nome e preço dele. O bot nunca inventa item nem valor.
export default {
  name: "catalogo",
  description: "Catálogo do negócio: produtos/serviços e preços cadastrados pelo admin",
  commands: ["catalogo", "catálogo", "produtos"],
  usage: `${PREFIX}catalogo | ${PREFIX}catalogo add nome = preço | ${PREFIX}catalogo remover <n>`,
  handle: async ({ args, fullArgs, remoteJid, isGroup, userLid, socket, prefix, sendReply, sendSuccessReply }) => {
    const p = prefix || PREFIX;
    const acao = String(args[0] || "").trim().toLowerCase();

    if (acao === "add" || acao === "adicionar") {
      if (isGroup && !(await isAdmin({ remoteJid, userLid, socket }))) {
        throw new InvalidParameterError("Só admin do grupo cadastra item no catálogo.");
      }
      const texto = fullArgs.replace(/^\S+\s*/, "");
      const [nome, ...resto] = texto.split("=");
      const preco = parsePreco(resto.join("=").trim());
      if (!nome?.trim() || !preco) {
        throw new InvalidParameterError(`Use: ${p}catalogo add nome do item = 49,90`);
      }
      const resultado = adicionarItemCatalogo(remoteJid, { nome: nome.trim(), preco });
      if (!resultado.ok) {
        throw new InvalidParameterError(
          resultado.motivo === "limite"
            ? "Catálogo cheio neste grupo. Remova um item antes de adicionar outro."
            : `Use: ${p}catalogo add nome do item = 49,90`,
        );
      }
      return sendSuccessReply(
        `Item cadastrado: *${resultado.item.nome}* — ${formatarReais(resultado.item.preco)} (${resultado.total} no catálogo). Veja com ${p}catalogo`,
      );
    }

    if (acao === "remover" || acao === "apagar" || acao === "del") {
      if (isGroup && !(await isAdmin({ remoteJid, userLid, socket }))) {
        throw new InvalidParameterError("Só admin do grupo remove item do catálogo.");
      }
      const removido = removerItemCatalogo(remoteJid, Number(args[1]));
      if (!removido) throw new InvalidParameterError(`Número inválido. Veja a lista com ${p}catalogo`);
      return sendSuccessReply(`Removido do catálogo: ${removido.nome}`);
    }

    const lista = listarCatalogo(remoteJid);
    const { negocio } = configClienteGrupo(remoteJid);
    if (!lista.length) {
      return sendReply(
        `🛍️ Ainda não tem catálogo cadastrado aqui.\nAdmin cadastra com: *${p}catalogo add nome do item = 49,90*`,
      );
    }
    return sendReply(
      `🛍️ *CATÁLOGO${negocio ? ` — ${negocio.toUpperCase()}` : ""}*\n\n` +
        lista
          .map((item, i) => `*${i + 1}.* ${item.nome} — *${formatarReais(item.preco)}*${item.descricao ? `\n${item.descricao}` : ""}`)
          .join("\n\n") +
        `\n\n💡 Pra pagar no Pix, pede pro admin gerar com *${p}cobrar <valor>*`,
    );
  },
};
