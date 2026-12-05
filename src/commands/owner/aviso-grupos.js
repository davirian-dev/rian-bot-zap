import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { isActiveGroup } from "../../utils/database.js";
import { errorLog } from "../../utils/logger.js";

const DELAY_BETWEEN_GROUPS_MS = 2000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default {
  name: "aviso-grupos",
  description: "Envia um comunicado para todos os grupos ativos do bot",
  commands: ["aviso-grupos", "avisogrupos", "broadcast", "bc"],
  usage: `${PREFIX}aviso-grupos [--todos] <mensagem>`,
  /**
   * @param {CommandHandleProps} props
   * @returns {Promise<void>}
   */
  handle: async ({ socket, fullArgs, sendReply, sendWaitReply, sendSuccessReply }) => {
    const raw = String(fullArgs || "").trim();
    if (!raw) {
      throw new InvalidParameterError(
        `Informe a mensagem!\nExemplo: ${PREFIX}aviso-grupos Aviso importante...\nCom marcação: ${PREFIX}aviso-grupos --todos Aviso importante...`,
      );
    }

    let tagAll = false;
    let messageText = raw;

    if (/^--todos\b/i.test(raw)) {
      tagAll = true;
      messageText = raw.replace(/^--todos\b/i, "").trim();
    }

    if (!messageText) {
      throw new InvalidParameterError(
        `Informe o texto após --todos!\nExemplo: ${PREFIX}aviso-grupos --todos Aviso importante...`,
      );
    }

    await sendWaitReply("Enviando comunicado para os grupos ativos...");

    const groupsMap = await socket.groupFetchAllParticipating();
    const groups = Object.values(groupsMap || {}).filter(
      (g) => g?.id?.endsWith("@g.us") && isActiveGroup(g.id),
    );

    if (!groups.length) {
      await sendReply("Nenhum grupo ativo encontrado.");
      return;
    }

    let sentCount = 0;
    let failCount = 0;

    for (let i = 0; i < groups.length; i++) {
      const group = groups[i];
      try {
        const payload = {
          text: `📢 *COMUNICADO OFICIAL*\n\n${messageText}`,
        };

        if (tagAll && Array.isArray(group.participants) && group.participants.length) {
          payload.mentions = group.participants.map((p) => p.id).filter(Boolean);
        }

        await socket.sendMessage(group.id, payload);
        sentCount++;
      } catch (err) {
        failCount++;
        errorLog(`[AvisoGrupos] Falha ao enviar para ${group.id}: ${err?.message || err}`);
      }

      if (i < groups.length - 1) {
        await sleep(DELAY_BETWEEN_GROUPS_MS);
      }
    }

    await sendSuccessReply(
      `Comunicado finalizado!\n✅ Enviados: *${sentCount}*\n❌ Falhas: *${failCount}*` +
        (tagAll ? "\n📣 Marcação geral: *ativada*" : ""),
    );
  },
};
