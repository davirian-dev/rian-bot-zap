import { PREFIX } from "../../config.js";
import { searchCreatorProfiles } from "../../services/creatorProfiles.js";

export default {
  name: "buscar",
  description: "Busca criadores cadastrados por cidade, UF, nicho ou plataforma",
  commands: ["buscar", "buscarcriador", "diretorio"],
  usage: `${PREFIX}buscar [cidade, nicho ou plataforma]

Exemplos:
${PREFIX}buscar Salvador
${PREFIX}buscar casal
${PREFIX}buscar Privacy`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, sendErrorReply, sendText, sendReact }) => {
    const query = (fullArgs || "").trim();
    if (!query) {
      return await sendErrorReply(
        `🔍 Informe o que deseja buscar.\nExemplos: *${PREFIX}buscar Salvador*, *${PREFIX}buscar casal* ou *${PREFIX}buscar collab*.`
      );
    }

    const matches = searchCreatorProfiles(query).slice(0, 15);
    if (matches.length === 0) {
      return await sendErrorReply(
        `Nenhum perfil encontrado para *"${query}"*.\n_Cadastre o seu com *${PREFIX}setperfil*!_`
      );
    }

    const mentions = matches.map((p) => p.jid).filter(Boolean);
    const lines = matches.map((p, idx) => {
      const tag = p.jid ? `@${p.jid.split("@")[0]}` : p.nomeArtistico;
      const collabIcon = p.collab ? "🤝 Collab ON" : "🔒 Collab OFF";
      const pvStatus = p.pv || "Com permissão 🔒";
      return (
        `${idx + 1}. *${p.nomeArtistico}* (${p.pronomes}) — ${tag}\n` +
        `   📍 ${p.cidade} | 🎯 ${p.nicho} | ${collabIcon}\n` +
        `   💬 PV: ${pvStatus} | 🔗 ${p.plataformas}`
      );
    });

    await sendReact("🔍");
    await sendText(
      `🔍 *RESULTADOS PARA "${query.toUpperCase()}" (${matches.length})*\n\n` +
      `${lines.join("\n\n")}\n\n` +
      `_Use *${PREFIX}perfil @usuario* para ver a ficha completa._`,
      mentions
    );
  },
};
