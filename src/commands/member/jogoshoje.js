import { PREFIX } from "../../config.js";
import { getJogosDoDia, formatEvent } from "../../utils/futebol.js";

export default {
  name: "jogoshoje",
  description: "Jogos de futebol de hoje nas principais ligas",
  commands: ["jogoshoje", "jogosdehoje"],
  usage: `${PREFIX}jogoshoje`,
  handle: async ({ sendReply }) => {
    let grupos;
    try {
      grupos = await getJogosDoDia();
    } catch {
      return sendReply("⚽ Não consegui pegar os jogos de hoje agora.");
    }
    if (!grupos.length) {
      return sendReply("⚽ Sem jogos hoje nas principais ligas que eu acompanho.");
    }
    const sections = grupos.map(
      ({ liga, events }) =>
        `*${liga.nome}*\n${events.slice(0, 10).map(formatEvent).join("\n")}`
    );
    return sendReply(`⚽ *JOGOS DE HOJE*\n\n${sections.join("\n\n")}`);
  },
};
