import { PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import {
  formatarReais,
  listarPedidos,
  marcarPedidoEntregue,
  pedidoPorId,
  precoDiaAluguel,
} from "../../services/dinheiroService.js";
import { STATUS_PEDIDO_TEXTO } from "../../services/dinheiroMensagens.js";
import {
  isMercadoPagoConfigured,
  mercadoPagoWebhookSecret,
  mercadoPagoWebhookUrl,
} from "../../services/mercadoPagoPix.js";
import { isShopeeAffiliateConfigured } from "../../services/shopeeAffiliate.js";
import { loadWeeklyOffers } from "../admin/oferta.js";

// Registro de pedidos + status da ativação do dinheiro. Só dono
// (pasta owner) e detalhado no menudono — membro usa !pagamento.
export default {
  name: "pedidos",
  description: "Pedidos da loja/aluguel e status Pix/afiliados (dono)",
  commands: ["pedidos"],
  usage: `${PREFIX}pedidos [status | entregar pedido-id]`,
  handle: async ({ args, remoteJid, sendReply }) => {
    const p = getPrefix(remoteJid);
    const sub = (args[0] || "").toLowerCase();

    if (sub === "status" || sub === "config") {
      const precoDia = precoDiaAluguel();
      return sendReply(
        `💰 *STATUS DO DINHEIRO (dono)*\n\n` +
          `• Mercado Pago Pix: ${isMercadoPagoConfigured() ? "✅ token configurado" : "⚠️ SEM MERCADOPAGO_ACCESS_TOKEN no .env (checkout em espera)"}\n` +
          `• Webhook MP: ${mercadoPagoWebhookSecret() ? "✅ assinatura configurada" : "⚠️ sem MERCADOPAGO_WEBHOOK_SECRET"} • URL pública: ${mercadoPagoWebhookUrl() || "não definida (polling de 60s confirma)"}\n` +
          `• Shopee Afiliados: ${isShopeeAffiliateConfigured() ? "✅ configurado" : "⚠️ sem SHOPEE_AFFILIATE_APP_ID/SECRET no .env"}\n` +
          `• Mercado Livre afiliado: catálogo manual com ${loadWeeklyOffers().length} oferta(s) (*${p}oferta add <link-sec>*)\n` +
          `• Preço renovação aluguel: ${precoDia ? `${formatarReais(precoDia)}/dia` : `⚠️ não definido (*${p}aluguel preco <valor/dia>*)`}\n\n` +
          `Pedidos: *${p}pedidos* • Entrega manual: *${p}pedidos entregar pedido-xxxx*`,
      );
    }

    if (sub === "entregar") {
      const pedidoId = args[1];
      if (!pedidoId) return sendReply(`⚠️ Usa: *${p}pedidos entregar pedido-xxxx*`);
      const resultado = marcarPedidoEntregue(pedidoId);
      if (!resultado.ok) return sendReply("⚠️ Pedido não encontrado.");
      return sendReply(`✅ Pedido *${pedidoId}* marcado como entregue.`);
    }

    if (sub && sub.startsWith("pedido-")) {
      const pedido = pedidoPorId(sub);
      if (!pedido) return sendReply("⚠️ Pedido não encontrado.");
      return sendReply(
        `🧾 *${pedido.id}* (${pedido.tipo}) — ${formatarReais(pedido.total)}\n` +
          `${STATUS_PEDIDO_TEXTO[pedido.status] || pedido.status}\n` +
          `Cliente: ${pedido.nome || "-"} (${pedido.userJid || pedido.userId})\n` +
          (pedido.grupoJid ? `Grupo: ${pedido.grupoJid} • ${pedido.dias} dia(s)\n` : "") +
          `Itens: ${(pedido.itens || []).map((i) => `${i.qtd}x ${i.nome}`).join(", ")}\n` +
          `Criado: ${new Date(pedido.criadoEm).toLocaleString("pt-BR")}` +
          (pedido.pagoEm ? `\nPago: ${new Date(pedido.pagoEm).toLocaleString("pt-BR")}` : ""),
      );
    }

    const pedidos = listarPedidos({ limite: 15 });
    if (!pedidos.length) {
      return sendReply(
        `🧾 Nenhum pedido ainda.\n\nStatus da ativação: *${p}pedidos status*\n` +
          `Cadastrar produto: *${p}produto add ...* • Demonstrar: *${p}menuloja*`,
      );
    }
    const linhas = pedidos
      .map(
        (ped) =>
          `• *${ped.id}* (${ped.tipo}) — ${formatarReais(ped.total)}\n  ${STATUS_PEDIDO_TEXTO[ped.status] || ped.status} • ${ped.nome || ped.userId}`,
      )
      .join("\n");
    const pagos = pedidos.filter((ped) => ["entregue", "manual_pendente"].includes(ped.status));
    const totalPago = pagos.reduce((s, ped) => s + ped.total, 0);
    return sendReply(
      `🧾 *ÚLTIMOS PEDIDOS*\n\n${linhas}\n\n` +
        `💰 Pagos nesta lista: *${formatarReais(totalPago)}* (${pagos.length})\n` +
        `Detalhe: *${p}pedidos pedido-xxxx* • Status Pix/afiliados: *${p}pedidos status*`,
    );
  },
};
