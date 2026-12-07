import { PREFIX } from "../../config.js";
import {
  activateAntiLinkGroup,
  activateExitGroup,
  activateWelcomeGroup,
  isActiveGroup,
} from "../../utils/database.js";
import { WarningError } from "../../errors/index.js";

export default {
  name: "ativar-tudo",
  description: "Ativa as funções recomendadas do grupo (use: portaria ou comunidade)",
  commands: ["ativar-tudo", "setup-grupo", "blindar-grupo", "iniciar-grupo"],
  usage: `${PREFIX}setup-grupo [portaria|comunidade]`,

  handle: async ({ remoteJid, isGroup, args, sendReply, sendSuccessReact }) => {
    if (!isGroup) {
      throw new WarningError("Esse comando só pode ser usado dentro de grupos!");
    }

    const perfil = (args[0] || "comunidade").toLowerCase();
    const isPortaria = perfil === "portaria";

    await sendSuccessReact();

    activateWelcomeGroup(remoteJid);
    activateExitGroup(remoteJid);
    if (!isPortaria) {
      activateAntiLinkGroup(remoteJid);
    }

    const msg = isPortaria
      ? `🚀 *SETUP PORTARIA ATIVADO!* 🔑\n\n` +
        `✅ *Boas-Vindas Oficiais:* Ativado (\`${PREFIX}welcome 1\`)\n` +
        `✅ *Aviso de Saída:* Ativado (\`${PREFIX}exit 1\`)\n` +
        `💡 *Dica:* mantenha \`${PREFIX}modo-hot off\` e \`${PREFIX}anti-spam on\` na Portaria.`
      : `🚀 *SETUP COMUNIDADE ATIVADO!* 🛡️✨\n\n` +
        `✅ *Boas-Vindas Oficiais:* Ativado (\`${PREFIX}welcome 1\`)\n` +
        `✅ *Aviso de Saída:* Ativado (\`${PREFIX}exit 1\`)\n` +
        `✅ *Anti-Link:* Ativado (\`${PREFIX}anti-link 1\`)\n` +
        `💡 *Dica:* mantenha \`${PREFIX}modo-hot on\` e \`${PREFIX}ia on\` na Comunidade.`;

    await sendReply(msg);
  }
};
