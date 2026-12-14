import { PREFIX } from "../../config.js";

export default {
  name: "cnpj",
  description: "Consulta empresa pelo CNPJ (BrasilAPI)",
  commands: ["cnpj"],
  usage: `${PREFIX}cnpj 19131243000197`,
  handle: async ({ fullArgs, sendReply }) => {
    const cnpj = (fullArgs || "").replace(/\D/g, "");
    if (cnpj.length !== 14) {
      return sendReply(`🏢 Usa: *${PREFIX}cnpj número com 14 dígitos*\nEx.: *${PREFIX}cnpj 19131243000197*`);
    }
    let d;
    try {
      const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
        headers: { "User-Agent": "ClubCasalzaumBot/1.0 (WhatsApp community bot)" },
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw new Error(String(r.status));
      d = await r.json();
    } catch {
      return sendReply("🏢 CNPJ não encontrado ou consulta indisponível agora.");
    }
    const formatado = cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    return sendReply(
      `🏢 *${d.razao_social || "Empresa"}*\n` +
        (d.nome_fantasia ? `🏷️ ${d.nome_fantasia}\n` : "") +
        `🔢 CNPJ: ${formatado}\n` +
        `📌 Situação: ${d.descricao_situacao_cadastral || "?"}${d.data_inicio_atividade ? ` • desde ${d.data_inicio_atividade.split("-").reverse().join("/")}` : ""}\n` +
        `💼 ${d.cnae_fiscal_descricao || ""}\n` +
        `📍 ${[d.logradouro, d.numero, d.bairro, d.municipio, d.uf].filter(Boolean).join(", ")}`
    );
  },
};
