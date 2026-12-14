import { PREFIX } from "../../config.js";
import { ehDonoOuAdmin } from "../../utils/devAccess.js";
import { tempoRelativo } from "../../services/devMonitor.js";

// !deploy — últimos deploys da Vercel (infraestrutura do dono).
// Só dono/admin e fora dos menus públicos (fica no !menudono).
// Precisa de VERCEL_TOKEN no .env; sem token, explica como ativar.

let cache = null; // { deployments, expira }
const CACHE_MS = 60 * 1000;

const ICONES = {
  READY: "✅",
  ERROR: "❌",
  BUILDING: "🔨",
  QUEUED: "⏳",
  INITIALIZING: "⏳",
  CANCELED: "🚫",
};

export function montarDeploys(deployments, filtro) {
  // Último deploy de cada projeto, mais recente primeiro.
  const porProjeto = new Map();
  for (const d of deployments) {
    const projeto = d.name || "projeto";
    if (filtro && !projeto.toLowerCase().includes(filtro)) continue;
    if (!porProjeto.has(projeto)) porProjeto.set(projeto, d);
  }
  const ultimos = [...porProjeto.values()]
    .sort((a, b) => (b.created || b.createdAt || 0) - (a.created || a.createdAt || 0))
    .slice(0, 8);
  if (!ultimos.length) {
    return filtro
      ? `🚀 Nenhum deploy recente de projeto com “${filtro}” no nome.`
      : "🚀 Nenhum deploy recente encontrado na conta da Vercel.";
  }
  const linhas = ultimos.map((d) => {
    const estado = d.state || d.readyState || "?";
    const icone = ICONES[estado] || "•";
    const quando = tempoRelativo(d.created || d.createdAt);
    const branch = d.meta?.githubCommitRef;
    const commit = (d.meta?.githubCommitMessage || "").split("\n")[0].slice(0, 60);
    const alvo = d.target === "production" ? "produção" : d.target || "";
    return (
      `${icone} *${d.name}* — ${estado} (${quando}${alvo ? ` • ${alvo}` : ""})` +
      (branch ? `\n   🌿 ${branch}${commit ? ` • ${commit}` : ""}` : commit ? `\n   ${commit}` : "")
    );
  });
  return `🚀 *ÚLTIMOS DEPLOYS — Vercel*\n\n${linhas.join("\n")}`;
}

export default {
  name: "deploy",
  description: "Últimos deploys da Vercel (só dono/admin)",
  commands: ["deploy", "deploys"],
  usage: `${PREFIX}deploy [projeto]`,
  handle: async ({ fullArgs, remoteJid, userLid, socket, webMessage, sendReply }) => {
    if (!(await ehDonoOuAdmin({ remoteJid, userLid, socket, webMessage }))) {
      return sendReply("🚀 Esse comando é só do dono/admin do bot.");
    }

    const token = process.env.VERCEL_TOKEN;
    if (!token) {
      return sendReply(
        "🚀 O !deploy ainda não foi ativado: falta o token da Vercel.\n\n" +
          "Pra ativar: cria um token em *vercel.com/account/tokens*, coloca `VERCEL_TOKEN=...` no .env do bot na VPS e reinicia o bot. Aí eu mostro o último deploy de cada projeto (READY/ERROR/BUILDING, branch e commit)."
      );
    }

    const filtro = (fullArgs || "").trim().toLowerCase() || null;
    try {
      if (!cache || cache.expira <= Date.now()) {
        const r = await fetch("https://api.vercel.com/v6/deployments?limit=50", {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(15000),
        });
        if (r.status === 401 || r.status === 403) {
          return sendReply(
            "🚀 A Vercel recusou o token (inválido ou vencido). Gera outro em *vercel.com/account/tokens* e troca o VERCEL_TOKEN no .env."
          );
        }
        if (!r.ok) throw new Error(String(r.status));
        const dados = await r.json();
        cache = { deployments: dados.deployments || [], expira: Date.now() + CACHE_MS };
      }
      return sendReply(montarDeploys(cache.deployments, filtro));
    } catch {
      return sendReply("🚀 Não consegui falar com a Vercel agora. Tenta de novo em alguns minutos.");
    }
  },
};
