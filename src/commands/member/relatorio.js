import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { isAdmin } from "../../middlewares/index.js";
import {
  PLANOS_CLIENTE,
  configClienteGrupo,
  listarAgendamentos,
  listarCatalogo,
  relatorioUsoGrupo,
} from "../../services/clientePlano.js";

// Relatório da semana pro admin do grupo (plano Médio+): uso agregado de
// comandos deste grupo, sem dado pessoal de membro.
export default {
  name: "relatorio",
  description: "Relatório de uso da semana do grupo (admin): comandos mais usados",
  commands: ["relatorio", "relatório", "uso"],
  usage: `${PREFIX}relatorio`,
  handle: async ({ remoteJid, isGroup, userLid, socket, prefix, sendReply }) => {
    const p = prefix || PREFIX;
    if (isGroup && !(await isAdmin({ remoteJid, userLid, socket }))) {
      throw new InvalidParameterError("Só admin do grupo vê o relatório de uso.");
    }
    const { dias, total, ranking } = relatorioUsoGrupo(remoteJid, { dias: 7 });
    const cfg = configClienteGrupo(remoteJid);
    const plano = cfg.plano ? PLANOS_CLIENTE[cfg.plano] : null;
    const pendentes = listarAgendamentos(remoteJid).filter((a) => a.status === "pendente").length;

    if (!total) {
      return sendReply(
        `📊 *RELATÓRIO DA SEMANA*\n\nAinda sem uso registrado neste grupo nos últimos ${dias} dias — o contador por grupo começou agora e enche conforme o pessoal usa.`,
      );
    }
    return sendReply(
      `📊 *RELATÓRIO DA SEMANA*${cfg.negocio ? ` — ${cfg.negocio}` : ""}\n` +
        `${plano ? `Plano: *${plano.nome}* (${plano.preco})\n` : ""}` +
        `Comandos usados: *${total}* nos últimos ${dias} dias\n\n` +
        `🏆 *Mais usados*\n` +
        ranking.slice(0, 10).map((r, i) => `*${i + 1}.* ${p}${r.comando} — ${r.usos}x`).join("\n") +
        (listarCatalogo(remoteJid).length ? `\n\n🛍️ Catálogo: ${listarCatalogo(remoteJid).length} item(ns) — ${p}catalogo` : "") +
        (pendentes ? `\n🗓️ Agendamentos pendentes: ${pendentes} — ${p}agendar lista` : ""),
    );
  },
};
