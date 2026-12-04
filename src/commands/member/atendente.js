import { OWNER_LID, PREFIX } from "../../config.js";
import { pauseHumanChat } from "../../middlewares/onMesssagesUpsert.js";
import { isGroup } from "../../utils/index.js";

export default {
  name: "atendente",
  description: "Pausa a automação no PV e transfere o atendimento para um humano",
  commands: ["atendente", "humano", "falarcomhumano"],
  usage: `${PREFIX}atendente [motivo opcional]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    fullArgs,
    remoteJid,
    pushName,
    socket,
    sendReply,
    sendReact,
  }) => {
    if (isGroup(remoteJid)) {
      return await sendReply(
        `👤 Para falar com um atendente humano, envie *${PREFIX}atendente* no meu *privado (PV)*.`
      );
    }

    pauseHumanChat(remoteJid, 30 * 60 * 1000);
    await sendReact("👤");

    const motivo = (fullArgs || "").trim();

    await sendReply(
      `👤 *Atendimento transferido para um humano!*\n\n` +
      `⏸️ Pausei a automação aqui por 30 minutos para que Davi ou Mari te atendam pessoalmente.\n` +
      `Pode mandar sua dúvida ou mensagem normalmente que já foram avisados!`
    );

    try {
      if (OWNER_LID && OWNER_LID !== remoteJid) {
        const contato = remoteJid.split("@")[0];
        await socket.sendMessage(OWNER_LID, {
          text:
            `🔔 *FILA DE SUPORTE HUMANO*\n\n` +
            `👤 *Contato:* ${pushName || contato} (${contato})\n` +
            (motivo ? `💬 *Motivo:* ${motivo}\n` : "") +
            `⏸️ *IA pausada por 30 min* neste PV (envie \`!bot on\` no chat para reativar antes).`,
        });
      }
    } catch (_) {
      // Falha silenciosa na notificação ao dono não deve quebrar o comando
    }
  },
};
