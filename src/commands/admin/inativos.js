import { PREFIX } from "../../config.js";
import { lerAtividadeMembros } from "../../services/groupActivityTracker.js";
import { isGroup, onlyNumbers } from "../../utils/index.js";

export default {
  name: "inativos",
  description:
    "Lista membros do grupo que não enviam mensagens há X dias (anti-curiosos)",
  commands: ["inativos", "fantasmas", "ghosts"],
  usage: `${PREFIX}inativos [dias]

Exemplo:
${PREFIX}inativos 7`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    socket,
    remoteJid,
    sendErrorReply,
    sendText,
    sendReact,
  }) => {
    if (!isGroup(remoteJid)) {
      return await sendErrorReply("Este comando só pode ser usado em grupos.");
    }

    const days = Math.max(1, Math.min(365, parseInt(args[0], 10) || 7));
    const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;

    const metadata = await socket.groupMetadata(remoteJid);
    const botDigits = onlyNumbers(socket.user?.id || "");
    const atividade = lerAtividadeMembros();

    const inactive = [];
    for (const p of metadata?.participants || []) {
      if (p.admin) continue;
      const digits = onlyNumbers(p.id);
      if (!digits || (botDigits && digits === botDigits)) continue;

      const reg = atividade[digits];
      const lastTime = reg?.ultimaMensagem
        ? new Date(reg.ultimaMensagem).getTime()
        : 0;

      if (!lastTime || lastTime < cutoffMs) {
        const diffDays = lastTime
          ? Math.floor((Date.now() - lastTime) / (24 * 60 * 60 * 1000))
          : null;
        inactive.push({ jid: p.id, diffDays });
      }
    }

    if (inactive.length === 0) {
      return await sendText(
        `✅ Nenhum membro inativo há mais de *${days} dia(s)* neste grupo!`
      );
    }

    const shown = inactive.slice(0, 30);
    const mentions = shown.map((item) => item.jid);
    const lines = shown.map((item, idx) => {
      const label =
        item.diffDays === null
          ? "sem mensagens registradas"
          : `${item.diffDays} dia(s) sem falar`;
      return `${idx + 1}. @${item.jid.split("@")[0]} — _${label}_`;
    });

    const extra =
      inactive.length > shown.length
        ? `\n\n_...e mais ${inactive.length - shown.length} membro(s) inativo(s)._`
        : "";

    await sendReact("👻");
    await sendText(
      `👻 *INATIVOS / FANTASMAS (+${days} dias)*\n` +
      `Total encontrado: *${inactive.length}* (excluindo admins)\n\n` +
      `${lines.join("\n")}${extra}`,
      mentions
    );
  },
};
