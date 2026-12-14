import os from "node:os";
import { PREFIX } from "../../config.js";
import pkg from "../../../package.json" with { type: "json" };
import { ehDonoOuAdmin } from "../../utils/devAccess.js";
import {
  checarSites,
  formatarBytes,
  formatarUptime,
} from "../../services/devMonitor.js";

// !status — saúde pública dos sites do dono (online, código HTTP, tempo).
// Membro comum vê só os sites; dono/admin vê também o detalhe interno
// do bot/VPS (uptime, memória, versão) — sem segredo, IP ou hostname.

export function montarStatusPublico(resultados) {
  const linhas = resultados.map((r) => {
    if (r.ok) return `✅ *${r.nome}* — online (${r.status} • ${r.ms}ms)`;
    if (r.status) return `⚠️ *${r.nome}* — respondeu HTTP ${r.status} (${r.ms}ms)`;
    return `❌ *${r.nome}* — fora do ar (${r.erro || "sem resposta"})`;
  });
  const online = resultados.filter((r) => r.ok).length;
  return (
    `🩺 *STATUS DOS SITES* (${online}/${resultados.length} no ar)\n\n` +
    linhas.join("\n")
  );
}

export function montarDetalheInterno() {
  const mem = process.memoryUsage();
  const carga = os.loadavg()[0];
  return (
    `\n\n🤖 *Bot/VPS (só dono/admin)*\n` +
    `• Versão: ${pkg.version} • Node ${process.version}\n` +
    `• Uptime do bot: ${formatarUptime(process.uptime())} • da VPS: ${formatarUptime(os.uptime())}\n` +
    `• Memória do bot: ${formatarBytes(mem.rss)} (heap ${formatarBytes(mem.heapUsed)})\n` +
    `• RAM livre: ${formatarBytes(os.freemem())} de ${formatarBytes(os.totalmem())}` +
    (carga ? ` • carga (1min): ${carga.toFixed(2).replace(".", ",")}` : "")
  );
}

export default {
  name: "status",
  description: "Status dos sites do dono (online, HTTP, tempo); detalhe do bot só p/ dono/admin",
  commands: ["status"],
  usage: `${PREFIX}status`,
  handle: async ({ remoteJid, userLid, socket, webMessage, sendReply }) => {
    try {
      const { resultados } = await checarSites();
      let texto = montarStatusPublico(resultados);
      if (await ehDonoOuAdmin({ remoteJid, userLid, socket, webMessage })) {
        texto += montarDetalheInterno();
      }
      return sendReply(texto);
    } catch {
      return sendReply("🩺 Não consegui checar os sites agora. Tenta de novo em 1 minuto.");
    }
  },
};
