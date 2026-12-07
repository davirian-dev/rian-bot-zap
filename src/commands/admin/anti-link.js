import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import {
  activateAntiLinkGroup,
  activateStrictAntiLinkGroup,
  deactivateAntiLinkGroup,
  deactivateStrictAntiLinkGroup,
} from "../../utils/database.js";
import { isFalse, isTrue } from "../../utils/index.js";

export default {
  name: "anti-link",
  description: "Ativa/desativa o anti-link no grupo (1 = flexível, total = bloqueia todos os links, 0 = desliga).",
  commands: ["anti-link", "antilink"],
  usage: `${PREFIX}anti-link (1/total/0)`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ args, sendReply, sendSuccessReact, remoteJid }) => {
    if (!args.length) {
      throw new InvalidParameterError(
        `Use:\n• *${PREFIX}anti-link 1* (flexível: bloqueia outros grupos, apostas e golpes; libera Insta/Sexlog/+18/notícias)\n• *${PREFIX}anti-link total* (bloqueia TODOS os links)\n• *${PREFIX}anti-link 0* (desliga)`
      );
    }

    const opt = args[0].toLowerCase().trim();
    const isTotal = ["total", "tudo", "estrito", "strict", "2"].includes(opt);
    const isFlex = isTrue(opt) || ["flex", "flexivel", "flexível"].includes(opt);
    const isOff = isFalse(opt);

    if (!isTotal && !isFlex && !isOff) {
      throw new InvalidParameterError(
        `Opção inválida! Use *1* (flexível), *total* (bloqueia todos os links) ou *0* (desligar).`
      );
    }

    if (isTotal) {
      activateStrictAntiLinkGroup(remoteJid);
      await sendSuccessReact();
      await sendReply("🔒 *Anti-Link TOTAL ativado!* Qualquer link enviado por membros será apagado e advertido.");
      return;
    }

    if (isFlex) {
      activateAntiLinkGroup(remoteJid);
      deactivateStrictAntiLinkGroup(remoteJid);
      await sendSuccessReact();
      await sendReply("🛡️ *Anti-Link FLEXÍVEL ativado!* Bloqueia outros grupos, apostas e golpes (libera Instagram, Sexlog, +18 e notícias).");
      return;
    }

    deactivateAntiLinkGroup(remoteJid);
    await sendSuccessReact();
    await sendReply("❌ *Anti-Link desativado* neste grupo.");
  },
};
