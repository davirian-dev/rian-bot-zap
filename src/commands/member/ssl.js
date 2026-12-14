import { PREFIX } from "../../config.js";
import {
  SITES_DO_DAVI,
  checarSsl,
  linhaSsl,
  normalizarHost,
} from "../../services/devMonitor.js";

// !ssl / !dominio — validade do certificado TLS (dias restantes).
// Sem argumento checa os domínios do dono; com argumento, o domínio pedido.

export default {
  name: "ssl",
  description: "Validade do certificado TLS/SSL de um domínio (ou dos sites do dono)",
  commands: ["ssl", "dominio"],
  usage: `${PREFIX}ssl ou ${PREFIX}ssl exemplo.com`,
  handle: async ({ fullArgs, sendReply }) => {
    const pedido = (fullArgs || "").trim();
    try {
      if (pedido) {
        const host = normalizarHost(pedido);
        if (!host) {
          return sendReply(
            `🔒 Usa: *${PREFIX}ssl dominio.com*\nEx.: *${PREFIX}ssl clubcasalzaum.vercel.app*\nSem domínio, eu checo os sites do dono.`
          );
        }
        const r = await checarSsl(host);
        return sendReply(`🔒 *Certificado SSL*\n\n${linhaSsl(r)}`);
      }
      const hosts = [...new Set(SITES_DO_DAVI.map((s) => new URL(s.url).hostname))];
      const resultados = await Promise.all(hosts.map(checarSsl));
      return sendReply(
        `🔒 *CERTIFICADOS SSL — sites do dono*\n\n` +
          resultados.map(linhaSsl).join("\n") +
          `\n\n_⚠️ aparece quando faltam menos de 15 dias pra vencer._`
      );
    } catch {
      return sendReply("🔒 Não consegui checar o certificado agora. Tenta de novo em alguns minutos.");
    }
  },
};
