import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { isAdmin } from "../../middlewares/index.js";
import {
  adicionarHorario,
  atualizarAgendamento,
  listarAgendamentos,
  listarHorarios,
  pedirAgendamento,
  removerHorario,
} from "../../services/clientePlano.js";

// Agendamento simples do cliente (plano Completo): admin define os
// horários/serviços, membro pede, admin confirma ou recusa. Sem
// confirmação automática — status nasce "pendente".
export default {
  name: "agendar",
  description: "Agendamento: ver horários, pedir, cancelar e (admin) confirmar",
  commands: ["agendar", "agendamento", "horarios", "horários"],
  usage: `${PREFIX}agendar | ${PREFIX}agendar <nº do horário> | ${PREFIX}agendar cancelar <n> | ${PREFIX}agendar horario add <texto> (admin)`,
  handle: async ({ args, fullArgs, remoteJid, isGroup, userLid, socket, prefix, webMessage, sendReply, sendSuccessReply }) => {
    const p = prefix || PREFIX;
    const acao = String(args[0] || "").trim().toLowerCase();
    const admin = !isGroup || (await isAdmin({ remoteJid, userLid, socket }));

    const exigirAdmin = () => {
      if (!admin) throw new InvalidParameterError("Só admin do grupo faz isso no agendamento.");
    };

    if (acao === "horario" || acao === "horário") {
      exigirAdmin();
      const sub = String(args[1] || "").trim().toLowerCase();
      if (sub === "add" || sub === "adicionar") {
        const texto = fullArgs.replace(/^\S+\s+\S+\s*/, "");
        const resultado = adicionarHorario(remoteJid, texto);
        if (!resultado.ok) {
          throw new InvalidParameterError(
            resultado.motivo === "duplicado"
              ? "Esse horário já está na lista."
              : resultado.motivo === "limite"
                ? "Lista de horários cheia neste grupo."
                : `Use: ${p}agendar horario add sábado 10h — corte`,
          );
        }
        return sendSuccessReply(`Horário cadastrado (${resultado.total} no total). Veja com ${p}agendar`);
      }
      if (sub === "remover" || sub === "apagar" || sub === "del") {
        const removido = removerHorario(remoteJid, Number(args[2]));
        if (!removido) throw new InvalidParameterError(`Número inválido. Veja a lista com ${p}agendar`);
        return sendSuccessReply(`Horário removido: ${removido}`);
      }
      throw new InvalidParameterError(`Use: ${p}agendar horario add <texto> ou ${p}agendar horario remover <n>`);
    }

    if (acao === "confirmar" || acao === "recusar") {
      exigirAdmin();
      const atualizado = atualizarAgendamento(remoteJid, Number(args[1]), {
        status: acao === "confirmar" ? "confirmado" : "recusado",
      });
      if (!atualizado) throw new InvalidParameterError(`Número inválido. Veja os pedidos com ${p}agendar lista`);
      return sendSuccessReply(
        `Agendamento ${atualizado.status}: *${atualizado.nome || "membro"}* — ${atualizado.horario}`,
      );
    }

    if (acao === "cancelar") {
      const lista = listarAgendamentos(remoteJid);
      const alvo = lista[Number(args[1]) - 1];
      if (!alvo) throw new InvalidParameterError(`Número inválido. Veja os pedidos com ${p}agendar lista`);
      if (!admin && alvo.userLid !== userLid) {
        throw new InvalidParameterError("Você só cancela o seu próprio agendamento.");
      }
      atualizarAgendamento(remoteJid, Number(args[1]), { status: "cancelado" });
      return sendSuccessReply(`Agendamento cancelado: ${alvo.horario}`);
    }

    if (acao === "lista" || acao === "pedidos") {
      const lista = listarAgendamentos(remoteJid)
        .map((a, i) => ({ ...a, numero: i + 1 }))
        .filter((a) => a.status !== "cancelado");
      if (!lista.length) return sendReply("🗓️ Nenhum agendamento por aqui ainda.");
      const icone = { pendente: "⏳", confirmado: "✅", recusado: "⛔" };
      return sendReply(
        `🗓️ *AGENDAMENTOS*\n\n` +
          lista
            .map((a) => `*${a.numero}.* ${icone[a.status] || "⏳"} ${a.nome || "membro"} — ${a.horario} (${a.status})`)
            .join("\n") +
          (admin ? `\n\nAdmin confirma com *${p}agendar confirmar <n>*` : ""),
      );
    }

    // Pedir um horário pelo número.
    const numero = Number(acao);
    if (Number.isInteger(numero) && numero >= 1) {
      const horarios = listarHorarios(remoteJid);
      const horario = horarios[numero - 1];
      if (!horario) throw new InvalidParameterError(`Horário inválido. Veja a lista com ${p}agendar`);
      const resultado = pedirAgendamento(remoteJid, {
        userLid,
        nome: webMessage?.pushName || "",
        horario,
      });
      if (!resultado.ok) throw new InvalidParameterError("Não consegui registrar o pedido agora.");
      return sendSuccessReply(
        `Pedido registrado ⏳ *${horario}*\nStatus: *pendente* — o admin confirma aqui no grupo. Cancela com *${p}agendar cancelar ${resultado.numero}*`,
      );
    }

    const horarios = listarHorarios(remoteJid);
    if (!horarios.length) {
      return sendReply(
        `🗓️ Ainda não tem horário cadastrado aqui.\nAdmin cadastra com: *${p}agendar horario add sábado 10h — corte*`,
      );
    }
    return sendReply(
      `🗓️ *HORÁRIOS DISPONÍVEIS*\n\n` +
        horarios.map((h, i) => `*${i + 1}.* ${h}`).join("\n") +
        `\n\nPede o teu com *${p}agendar <número>* — o admin confirma depois.`,
    );
  },
};
