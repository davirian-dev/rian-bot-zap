import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { isAdmin, isBotOwner } from "../../middlewares/index.js";
import {
  PLANOS_CLIENTE,
  configClienteGrupo,
  definirConfigClienteGrupo,
  mascararChavePix,
  normalizarPlano,
} from "../../services/clientePlano.js";

// Setup do cliente de aluguel: admin do grupo define o nome do negócio
// (aparece no menu/catálogo); trocar de plano é só o dono do bot.
export default {
  name: "cliente",
  description: "Setup do cliente: nome do negócio, plano atual e status do Pix",
  commands: ["cliente", "negocio", "negócio"],
  usage: `${PREFIX}cliente | ${PREFIX}cliente nome <nome do negócio> (admin)`,
  handle: async ({ args, fullArgs, remoteJid, isGroup, userLid, socket, prefix, sendReply, sendSuccessReply }) => {
    const p = prefix || PREFIX;
    const acao = String(args[0] || "").trim().toLowerCase();
    const admin = !isGroup || (await isAdmin({ remoteJid, userLid, socket }));

    if (acao === "nome") {
      if (!admin) throw new InvalidParameterError("Só admin do grupo define o nome do negócio.");
      const nome = fullArgs.replace(/^\S+\s*/, "").trim().slice(0, 60);
      if (!nome) throw new InvalidParameterError(`Use: ${p}cliente nome Barbearia do Zé`);
      definirConfigClienteGrupo(remoteJid, { negocio: nome });
      return sendSuccessReply(`Nome do negócio salvo: *${nome}*. Ele aparece no ${p}menu e no ${p}catalogo.`);
    }

    if (acao === "plano") {
      // Trocar plano é decisão comercial do dono do bot, não do cliente.
      if (!isBotOwner({ userLid })) {
        const cfg = configClienteGrupo(remoteJid);
        const plano = cfg.plano ? PLANOS_CLIENTE[cfg.plano] : null;
        return sendReply(
          plano
            ? `📦 Plano atual deste grupo: *${plano.nome}* (${plano.preco}). Pra mudar de plano, fala com o dono do bot.`
            : "📦 Este grupo não está num plano de aluguel.",
        );
      }
      const novo = normalizarPlano(args[1]);
      if (!novo) throw new InvalidParameterError(`Use: ${p}cliente plano basico|medio|completo`);
      definirConfigClienteGrupo(remoteJid, { plano: novo });
      return sendSuccessReply(`Plano deste grupo agora é *${PLANOS_CLIENTE[novo].nome}* (${PLANOS_CLIENTE[novo].preco}).`);
    }

    const cfg = configClienteGrupo(remoteJid);
    const plano = cfg.plano ? PLANOS_CLIENTE[cfg.plano] : null;
    return sendReply(
      `🏪 *CLIENTE*\n\n` +
        `Negócio: *${cfg.negocio || "não definido"}*${admin ? ` (define com ${p}cliente nome <nome>)` : ""}\n` +
        `Plano: *${plano ? `${plano.nome} (${plano.preco})` : "sem plano de aluguel"}*\n` +
        `Pix: ${cfg.chavePix ? `configurado (${mascararChavePix(cfg.chavePix)})` : "não configurado"}\n` +
        `Catálogo: ${cfg.catalogo.length} item(ns) • Horários: ${cfg.horarios.length}`,
    );
  },
};
