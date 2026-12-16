import { PREFIX } from "../../config.js";
import {
  definirPrecoDiaAluguel,
  formatarReais,
  lerAlugueis,
  precoDiaAluguel,
  salvarAlugueis,
} from "../../services/dinheiroService.js";
import {
  PLANOS_CLIENTE,
  configClienteGrupo,
  definirConfigClienteGrupo,
  normalizarPlano,
} from "../../services/clientePlano.js";

// Controle de aluguel do bot por grupo (dono). Grupo SEM registro
// segue livre (regra atual, Club não é afetado); grupo com registro
// vencido bloqueia comandos até renovar — o membro renova pagando
// Pix com !renovar (liberação automática), ou o dono estende aqui.
// Preço da renovação: !aluguel preco <valor/dia>.
export default {
  name: "aluguel",
  description: "Controle de aluguel do bot por grupo + preço da renovação Pix",
  commands: ["aluguel", "alugar"],
  usage: `${PREFIX}aluguel <dias|status|remover|preco valor-dia|plano basico|medio|completo>`,
  handle: async ({ args, remoteJid, sendReply }) => {
    const d = lerAlugueis();
    const acao = (args[0] || "status").toLowerCase();

    if (acao === "preco" || acao === "preço") {
      if (!args[1]) {
        const atual = precoDiaAluguel();
        return sendReply(
          atual
            ? `💰 Preço da renovação: *${formatarReais(atual)}/dia* (30 dias = ${formatarReais(atual * 30)}).\nMudar: *${PREFIX}aluguel preco 1,50*`
            : `⚠️ Preço da renovação não definido. Define: *${PREFIX}aluguel preco 1,50* (valor por dia)`,
        );
      }
      const resultado = definirPrecoDiaAluguel(args[1]);
      if (!resultado.ok) return sendReply(`⚠️ Valor inválido. Usa: *${PREFIX}aluguel preco 1,50*`);
      return sendReply(
        `✅ Preço da renovação: *${formatarReais(resultado.preco)}/dia* (30 dias = ${formatarReais(resultado.preco * 30)}).\n` +
          `Membro do grupo alugado renova com *${PREFIX}renovar 30* no Pix.`,
      );
    }

    if (acao === "plano") {
      const novo = normalizarPlano(args[1]);
      if (!novo) {
        const atual = configClienteGrupo(remoteJid).plano;
        return sendReply(
          `📦 Plano deste grupo: *${atual ? PLANOS_CLIENTE[atual].nome : "sem plano"}*\nMudar: *${PREFIX}aluguel plano basico|medio|completo*`,
        );
      }
      definirConfigClienteGrupo(remoteJid, { plano: novo });
      return sendReply(
        `📦 Plano deste grupo agora é *${PLANOS_CLIENTE[novo].nome}* (${PLANOS_CLIENTE[novo].preco}). Menu e comandos já seguem o plano.`,
      );
    }

    if (acao === "status") {
      const a = d[remoteJid];
      if (!a) return sendReply("🔓 Grupo sem aluguel registrado (livre).");
      const dias = Math.ceil((a.expiraEm - Date.now()) / 86400000);
      return sendReply(
        dias > 0
          ? `✅ Aluguel ativo — faltam *${dias} dia(s)*\n📅 Vence em ${new Date(a.expiraEm).toLocaleDateString("pt-BR")}`
          : "⛔ Aluguel vencido.",
      );
    }
    if (acao === "remover") {
      delete d[remoteJid];
      salvarAlugueis(d);
      return sendReply("🔓 Aluguel removido, grupo livre.");
    }
    const dias = parseInt(acao, 10);
    if (!dias || dias < 1) {
      return sendReply(
        `💰 Usa: *${PREFIX}aluguel 30* (dias), *${PREFIX}aluguel status*, *${PREFIX}aluguel remover*, *${PREFIX}aluguel preco 1,50*`,
      );
    }
    const base = Math.max(Date.now(), d[remoteJid]?.expiraEm || 0);
    d[remoteJid] = { ...(d[remoteJid] || {}), expiraEm: base + dias * 86400000, ativadoEm: d[remoteJid]?.ativadoEm || Date.now() };
    salvarAlugueis(d);
    await sendReply(
      `✅ Aluguel ativado por *${dias} dia(s)*\n📅 Vence em ${new Date(d[remoteJid].expiraEm).toLocaleDateString("pt-BR")}`,
    );
  },
};
