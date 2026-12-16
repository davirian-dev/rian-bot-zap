import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { isAdmin } from "../../middlewares/index.js";
import { formatarReais, parsePreco } from "../../services/dinheiroService.js";
import {
  configClienteGrupo,
  definirConfigClienteGrupo,
  gerarBrCodePix,
  mascararChavePix,
} from "../../services/clientePlano.js";

// Cobrança Pix do cliente (plano Completo): BR Code copia-e-cola com a
// chave que o ADMIN configurou. Sem chave, não inventa nada. Não confirma
// pagamento automaticamente — quem recebe confere no banco dele.
export default {
  name: "cobrar",
  description: "Gera cobrança Pix copia-e-cola com a chave configurada pelo admin do grupo",
  commands: ["cobrar", "cobranca", "cobrança"],
  usage: `${PREFIX}cobrar <valor> [descrição] | ${PREFIX}cobrar config chave <chave> (admin)`,
  handle: async ({ args, fullArgs, remoteJid, isGroup, userLid, socket, prefix, sendReply, sendSuccessReply }) => {
    const p = prefix || PREFIX;
    const acao = String(args[0] || "").trim().toLowerCase();
    const admin = !isGroup || (await isAdmin({ remoteJid, userLid, socket }));

    if (acao === "config" || acao === "configurar") {
      if (!admin) throw new InvalidParameterError("Só admin do grupo configura a chave Pix.");
      const campo = String(args[1] || "").trim().toLowerCase();
      const valor = fullArgs.replace(/^\S+\s+\S+\s*/, "").trim();
      if (!["chave", "nome", "cidade"].includes(campo) || !valor) {
        throw new InvalidParameterError(
          `Use:\n*${p}cobrar config chave <sua chave Pix>*\n*${p}cobrar config nome <nome do recebedor>*\n*${p}cobrar config cidade <cidade>*`,
        );
      }
      const patch =
        campo === "chave" ? { chavePix: valor.slice(0, 120) }
        : campo === "nome" ? { nomePix: valor.slice(0, 60) }
        : { cidadePix: valor.slice(0, 40) };
      definirConfigClienteGrupo(remoteJid, patch);
      return sendSuccessReply(
        campo === "chave"
          ? `Chave Pix salva (${mascararChavePix(valor)}). Apaga a mensagem com a chave por segurança. Gera cobrança com *${p}cobrar 49,90*`
          : `Salvo. Gera cobrança com *${p}cobrar 49,90*`,
      );
    }

    if (acao === "status") {
      const cfg = configClienteGrupo(remoteJid);
      return sendReply(
        cfg.chavePix
          ? `💠 Pix configurado: chave ${mascararChavePix(cfg.chavePix)}${cfg.nomePix ? ` • ${cfg.nomePix}` : ""}`
          : `💠 Pix ainda não configurado aqui.\nAdmin configura com *${p}cobrar config chave <chave>*`,
      );
    }

    const valor = parsePreco(args[0]);
    if (!valor) {
      throw new InvalidParameterError(`Use: ${p}cobrar 49,90 [descrição]`);
    }
    const cfg = configClienteGrupo(remoteJid);
    if (!cfg.chavePix) {
      return sendReply(
        `💠 Ainda não tem chave Pix configurada neste grupo, então não consigo gerar a cobrança.\nAdmin configura com *${p}cobrar config chave <chave>*`,
      );
    }
    const descricao = fullArgs.replace(/^\S+\s*/, "").trim().slice(0, 60);
    const brCode = gerarBrCodePix({
      chave: cfg.chavePix,
      valor,
      nome: cfg.nomePix || cfg.negocio,
      cidade: cfg.cidadePix,
      descricao,
      txid: `rian${Date.now().toString(36)}`,
    });
    if (!brCode) throw new InvalidParameterError("Não consegui gerar o código Pix. Confere a chave configurada.");

    await sendReply(
      `💠 *COBRANÇA PIX — ${formatarReais(valor)}*${descricao ? `\n${descricao}` : ""}\n\nCopia o código da próxima mensagem e cola no app do banco.\n⚠️ O bot não confirma o pagamento sozinho — manda o comprovante aqui pro admin conferir.`,
    );
    return sendReply(brCode);
  },
};
