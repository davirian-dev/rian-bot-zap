import { PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import {
  cancelarPedido,
  conferirPedido,
  formatarReais,
  pedidosDoUsuario,
} from "../../services/dinheiroService.js";
import { STATUS_PEDIDO_TEXTO } from "../../services/dinheiroMensagens.js";

// Status do pedido/pagamento Pix. Conferir aqui força o polling na
// hora (além do automático de 60s e do webhook quando houver HTTPS).
// Liberado de grupo com aluguel vencido (ver dynamicCommand): é o
// caminho pra confirmar a renovação.
export default {
  name: "pagamento",
  description: "Status do seu pedido/pagamento Pix (confere na hora)",
  commands: ["pagamento", "meupedido", "meuspedidos"],
  usage: `${PREFIX}pagamento [pedido-id | cancelar pedido-id]`,
  handle: async ({ args, remoteJid, userLid, socket, sendReply }) => {
    const p = getPrefix(remoteJid);
    const userId = userLid || remoteJid;
    const sub = (args[0] || "").toLowerCase();

    if (sub === "cancelar") {
      const pedidoId = args[1];
      if (!pedidoId) return sendReply(`⚠️ Usa: *${p}pagamento cancelar pedido-xxxx*`);
      const meus = pedidosDoUsuario(userId);
      if (!meus.some((ped) => ped.id === pedidoId)) {
        return sendReply("⚠️ Esse pedido não é teu (ou não existe).");
      }
      try {
        const resultado = await cancelarPedido(pedidoId);
        if (!resultado.ok) return sendReply(`⚠️ Não dá pra cancelar: status atual é *${resultado.pedido?.status || resultado.motivo}*.`);
        return sendReply(`🚫 Pedido *${pedidoId}* cancelado. Nenhuma cobrança fica pendente.`);
      } catch (err) {
        return sendReply(`❌ Erro ao cancelar no Mercado Pago: ${err.message}`);
      }
    }

    const pedidoId = args[0];
    if (!pedidoId) {
      const meus = pedidosDoUsuario(userId).slice(-5).reverse();
      if (!meus.length) {
        return sendReply(`🧾 Nenhum pedido teu ainda.\n\nLoja: *${p}loja* • Renovar aluguel: *${p}renovar*`);
      }
      const linhas = meus
        .map(
          (ped) =>
            `• *${ped.id}* — ${formatarReais(ped.total)}\n  ${STATUS_PEDIDO_TEXTO[ped.status] || ped.status}`,
        )
        .join("\n");
      return sendReply(`🧾 *SEUS PEDIDOS*\n\n${linhas}\n\nDetalhe/conferir: *${p}pagamento pedido-xxxx*`);
    }

    const meus = pedidosDoUsuario(userId);
    if (!meus.some((ped) => ped.id === pedidoId)) {
      return sendReply("⚠️ Esse pedido não é teu (ou não existe). Vê os teus: *" + p + "pagamento*");
    }
    let resultado;
    try {
      resultado = await conferirPedido(pedidoId, { socket });
    } catch (err) {
      return sendReply(`❌ Não consegui conferir no Mercado Pago agora: ${err.message}`);
    }
    const pedido = resultado.pedido;
    const itens = (pedido.itens || []).map((i) => `• ${i.qtd}x ${i.nome}`).join("\n");
    return sendReply(
      `🧾 *Pedido ${pedido.id}* — ${formatarReais(pedido.total)}\n${itens}\n\n` +
        `${STATUS_PEDIDO_TEXTO[pedido.status] || pedido.status}` +
        (pedido.status === "aguardando_pagamento" && pedido.qrCode
          ? `\n\n💳 Pix copia-e-cola:\n\`\`\`${pedido.qrCode}\`\`\`\nCancelar: *${p}pagamento cancelar ${pedido.id}*`
          : ""),
    );
  },
};
