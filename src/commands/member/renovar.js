import { PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import {
  checkoutRenovacaoAluguel,
  formatarReais,
  lerAlugueis,
  precoDiaAluguel,
} from "../../services/dinheiroService.js";
import { enviarCobrancaPix } from "../../services/dinheiroMensagens.js";
import { MSG_PIX_NAO_ATIVADO } from "../../services/mercadoPagoPix.js";

// Renovação do aluguel do bot pagando Pix, com liberação automática
// após confirmação (webhook ou polling). Só funciona em grupo COM
// registro de aluguel — grupo sem registro segue livre, nada é
// cobrado. Liberado mesmo com aluguel vencido (dynamicCommand),
// senão o grupo vencido nunca conseguiria renovar.
export default {
  name: "renovar",
  description: "Renova o aluguel do bot neste grupo pagando Pix",
  commands: ["renovar", "renovacao"],
  usage: `${PREFIX}renovar [dias|status]`,
  handle: async ({ args, remoteJid, userLid, userJid, pushName, sendReply, sendImageFromBuffer }) => {
    const p = getPrefix(remoteJid);
    if (!remoteJid?.endsWith("@g.us")) {
      return sendReply("⚠️ Usa esse comando dentro do grupo alugado que queres renovar.");
    }
    const registro = lerAlugueis()[remoteJid];
    if (!registro) {
      return sendReply(
        "🔓 Este grupo não tem aluguel registrado — o bot está livre aqui, nada pra renovar.\n" +
          `_Dono ativa aluguel com_ *${p}aluguel 30* _(no menudono)._`,
      );
    }
    const diasRestantes = Math.ceil((registro.expiraEm - Date.now()) / 86400000);
    const vencimento = new Date(registro.expiraEm).toLocaleDateString("pt-BR");
    const precoDia = precoDiaAluguel();
    const sub = (args[0] || "").toLowerCase();

    if (!sub || sub === "status") {
      return sendReply(
        (diasRestantes > 0
          ? `✅ Aluguel ativo — faltam *${diasRestantes} dia(s)* (vence ${vencimento}).`
          : `⛔ Aluguel vencido em ${vencimento}.`) +
          (precoDia
            ? `\n\n💰 Renovação: *${formatarReais(precoDia)}/dia*\n` +
              `• *${p}renovar 30* — ${formatarReais(precoDia * 30)} no Pix, libera automático\n` +
              `• Outro prazo: *${p}renovar <dias>*`
            : `\n\n⚠️ O dono ainda não definiu o preço da renovação (*${p}aluguel preco <valor/dia>* no menudono).`),
      );
    }

    const dias = parseInt(sub, 10);
    if (!dias || dias < 1 || dias > 365) {
      return sendReply(`⚠️ Usa: *${p}renovar 30* (dias, de 1 a 365) ou *${p}renovar status*`);
    }
    let resultado;
    try {
      resultado = await checkoutRenovacaoAluguel({
        grupoJid: remoteJid,
        userId: userLid || remoteJid,
        userJid,
        nome: pushName,
        dias,
      });
    } catch (err) {
      return sendReply(`❌ Não consegui gerar a cobrança Pix agora: ${err.message}`);
    }
    if (!resultado.ok && resultado.motivo === "pix_nao_ativado") {
      return sendReply(
        `💰 Renovar por *${dias} dia(s)* sairia *${formatarReais(resultado.total)}*.\n\n${MSG_PIX_NAO_ATIVADO}`,
      );
    }
    if (!resultado.ok && resultado.motivo === "sem_preco") {
      return sendReply("⚠️ O dono ainda não definiu o preço da renovação. Fala com ele!");
    }
    if (!resultado.ok) return sendReply(`⚠️ Não deu pra renovar: ${resultado.motivo}`);
    return enviarCobrancaPix({
      pedido: resultado.pedido,
      cobranca: resultado.cobranca,
      prefixo: p,
      sendReply,
      sendImageFromBuffer,
    });
  },
};
