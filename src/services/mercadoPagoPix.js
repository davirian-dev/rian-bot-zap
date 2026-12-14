// Mercado Pago Pix (genérico: loja, aluguel e qualquer projeto do bot).
//
// Ativação (dono): MERCADOPAGO_ACCESS_TOKEN no .env — credencial de
// produção em mercadopago.com.br/developers/panel (começa com APP_USR-),
// conta com chave Pix cadastrada. Sem token, nada aqui cobra ninguém:
// os comandos respondem a mensagem amigável de ativação (mesmo padrão
// do !checarlink sem VIRUSTOTAL_API_KEY).
//
// Webhook: MERCADOPAGO_WEBHOOK_SECRET (assinatura secreta do painel) +
// MERCADOPAGO_WEBHOOK_URL pública HTTPS (opcional; sem ela o polling de
// status do dinheiroService confirma o pagamento do mesmo jeito).
// O token NUNCA é logado nem devolvido em mensagem.
import crypto from "node:crypto";

const MP_API = "https://api.mercadopago.com";

export function mercadoPagoToken(env = process.env) {
  return String(env.MERCADOPAGO_ACCESS_TOKEN || "").trim();
}

export function isMercadoPagoConfigured(env = process.env) {
  return mercadoPagoToken(env).length > 0;
}

export function mercadoPagoWebhookSecret(env = process.env) {
  return String(env.MERCADOPAGO_WEBHOOK_SECRET || "").trim();
}

export function mercadoPagoWebhookUrl(env = process.env) {
  const url = String(env.MERCADOPAGO_WEBHOOK_URL || "").trim();
  return /^https:\/\//i.test(url) ? url : "";
}

export const MSG_PIX_NAO_ATIVADO =
  "💳 *Pagamento Pix ainda não ativado neste bot.*\n\n" +
  "Dá pra navegar na loja e montar o carrinho normalmente — só o " +
  "checkout fica esperando o dono ligar o Mercado Pago.\n\n" +
  "_Dono: pegue o Access Token de produção (começa com APP_USR-) em " +
  "mercadopago.com.br/developers/panel, cadastre uma chave Pix na conta " +
  "e coloque MERCADOPAGO_ACCESS_TOKEN no .env do bot._";

async function mpFetch(caminho, { token, fetchImpl = fetch, method = "GET", body, idempotencyKey } = {}) {
  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
  if (idempotencyKey) headers["X-Idempotency-Key"] = idempotencyKey;
  const res = await fetchImpl(`${MP_API}${caminho}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const detalhe =
      data?.message || data?.error || `HTTP ${res.status}`;
    const err = new Error(`Mercado Pago: ${detalhe}`);
    err.status = res.status;
    err.mpData = data;
    throw err;
  }
  return data;
}

/**
 * Cria cobrança Pix. Retorna { id, status, qrCode (copia-e-cola),
 * qrCodeBase64 (PNG), ticketUrl, expiraEm, valor, externalReference }.
 * payerEmail: o MP exige um e-mail do pagador; sem e-mail real do
 * membro usamos um placeholder derivado do pedido (o Pix em si não
 * depende dele). Nunca inventa pagamento: sem token, lança
 * erro com code PIX_NAO_ATIVADO antes de qualquer chamada.
 */
export async function criarCobrancaPix({
  valor,
  descricao,
  externalReference,
  payerEmail,
  expiraMinutos = 30,
  env = process.env,
  fetchImpl = fetch,
  token = mercadoPagoToken(env),
  agora = Date.now(),
} = {}) {
  if (!token) {
    const err = new Error("MERCADOPAGO_ACCESS_TOKEN não configurado");
    err.code = "PIX_NAO_ATIVADO";
    throw err;
  }
  const valorNum = Math.round(Number(valor) * 100) / 100;
  if (!Number.isFinite(valorNum) || valorNum <= 0) {
    throw new Error("Valor da cobrança inválido");
  }
  const expiraEm = agora + Math.max(5, expiraMinutos) * 60000;
  const body = {
    transaction_amount: valorNum,
    description: String(descricao || "Pagamento Pix").slice(0, 250),
    payment_method_id: "pix",
    external_reference: String(externalReference || ""),
    date_of_expiration: new Date(expiraEm).toISOString(),
    payer: {
      email:
        payerEmail && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(payerEmail)
          ? payerEmail
          : `pedido+${String(externalReference || "pix").replace(/[^a-z0-9-]/gi, "")}@example.com`,
    },
  };
  const webhookUrl = mercadoPagoWebhookUrl(env);
  if (webhookUrl) body.notification_url = webhookUrl;

  const data = await mpFetch("/v1/payments", {
    token,
    fetchImpl,
    method: "POST",
    body,
    // Mesma referência = mesma cobrança se a chamada repetir.
    idempotencyKey: `pix-${externalReference}`,
  });
  const tx = data?.point_of_interaction?.transaction_data || {};
  return {
    id: String(data.id),
    status: data.status || "pending",
    statusDetail: data.status_detail || "",
    valor: data.transaction_amount ?? valorNum,
    qrCode: tx.qr_code || "",
    qrCodeBase64: tx.qr_code_base64 || "",
    ticketUrl: tx.ticket_url || "",
    externalReference: data.external_reference || externalReference,
    expiraEm: data.date_of_expiration
      ? new Date(data.date_of_expiration).getTime()
      : expiraEm,
    raw: data,
  };
}

export async function consultarPagamentoPix(id, { env = process.env, fetchImpl = fetch, token = mercadoPagoToken(env) } = {}) {
  if (!token) {
    const err = new Error("MERCADOPAGO_ACCESS_TOKEN não configurado");
    err.code = "PIX_NAO_ATIVADO";
    throw err;
  }
  const data = await mpFetch(`/v1/payments/${encodeURIComponent(id)}`, {
    token,
    fetchImpl,
  });
  return {
    id: String(data.id),
    status: data.status || "",
    statusDetail: data.status_detail || "",
    valor: data.transaction_amount ?? null,
    externalReference: data.external_reference || "",
    aprovadoEm: data.date_approved ? new Date(data.date_approved).getTime() : null,
    expiraEm: data.date_of_expiration
      ? new Date(data.date_of_expiration).getTime()
      : null,
    raw: data,
  };
}

export async function cancelarPagamentoPix(id, { env = process.env, fetchImpl = fetch, token = mercadoPagoToken(env) } = {}) {
  if (!token) {
    const err = new Error("MERCADOPAGO_ACCESS_TOKEN não configurado");
    err.code = "PIX_NAO_ATIVADO";
    throw err;
  }
  const data = await mpFetch(`/v1/payments/${encodeURIComponent(id)}`, {
    token,
    fetchImpl,
    method: "PUT",
    body: { status: "cancelled" },
  });
  return { id: String(data.id), status: data.status || "cancelled", raw: data };
}

/**
 * Valida a assinatura do webhook do Mercado Pago (x-signature).
 * Manifest oficial: "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
 * HMAC-SHA256 com a assinatura secreta do painel. Comparação em
 * tempo constante. Sem secret configurado, retorna false (o endpoint
 * responde 503 e o polling segue confirmando — nunca libera no escuro).
 */
export function validarAssinaturaWebhookMP({
  xSignature,
  xRequestId,
  dataId,
  secret = mercadoPagoWebhookSecret(),
} = {}) {
  if (!secret || !xSignature || dataId == null || dataId === "") return false;
  const partes = {};
  for (const trecho of String(xSignature).split(",")) {
    const [chave, ...resto] = trecho.split("=");
    if (chave && resto.length) partes[chave.trim()] = resto.join("=").trim();
  }
  const ts = partes.ts;
  const v1 = partes.v1;
  if (!ts || !v1) return false;
  // Id alfanumérico vai em minúsculas no manifest (regra do MP).
  const idManifest = /^[a-z0-9]+$/i.test(String(dataId))
    ? String(dataId).toLowerCase()
    : String(dataId);
  const manifest = `id:${idManifest};request-id:${xRequestId || ""};ts:${ts};`;
  const esperado = crypto
    .createHmac("sha256", secret)
    .update(manifest)
    .digest("hex");
  const a = Buffer.from(esperado, "utf8");
  const b = Buffer.from(v1.toLowerCase(), "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
