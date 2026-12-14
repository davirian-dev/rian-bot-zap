// Textos compartilhados dos comandos de dinheiro (loja/carrinho/
// pagamento/renovar) pra não duplicar a mensagem de cobrança Pix.
import { formatarReais } from "./dinheiroService.js";

export function textoCobrancaPix(pedido, cobranca, prefixo = "!") {
  const expira = pedido.expiraEm
    ? new Date(pedido.expiraEm).toLocaleTimeString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  return (
    `🧾 *Pedido ${pedido.id}* — ${formatarReais(pedido.total)}\n` +
    (pedido.itens?.length
      ? pedido.itens.map((i) => `• ${i.qtd}x ${i.nome}`).join("\n") + "\n"
      : "") +
    `\n💳 *Paga no Pix* (QR na imagem acima${expira ? `, vale até ${expira}` : ""}):\n\n` +
    `\`\`\`${cobranca.qrCode}\`\`\`\n\n` +
    `👆 Copia o código acima e cola no Pix copia-e-cola do teu banco.\n` +
    `Assim que o pagamento cair, eu libero automático aqui. ` +
    `Pra conferir: *${prefixo}pagamento ${pedido.id}*`
  );
}

/** Manda QR (imagem) + copia-e-cola; sem QR base64, só o texto. */
export async function enviarCobrancaPix({ pedido, cobranca, prefixo, sendReply, sendImageFromBuffer }) {
  const texto = textoCobrancaPix(pedido, cobranca, prefixo);
  if (cobranca.qrCodeBase64 && typeof sendImageFromBuffer === "function") {
    try {
      await sendImageFromBuffer(Buffer.from(cobranca.qrCodeBase64, "base64"), texto);
      return;
    } catch {
      // cai pro texto abaixo
    }
  }
  await sendReply(texto);
}

export const STATUS_PEDIDO_TEXTO = {
  aguardando_pagamento: "⏳ Aguardando pagamento Pix",
  entregue: "✅ Pago e entregue",
  manual_pendente: "🛎️ Pago — entrega manual em andamento (o dono foi avisado)",
  expirado: "⌛ Expirado (gera outro no checkout)",
  cancelado: "🚫 Cancelado",
};
