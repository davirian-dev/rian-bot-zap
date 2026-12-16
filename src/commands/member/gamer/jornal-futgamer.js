import { PREFIX } from "../../../config.js";
import { ACTIVE_PROFILE } from "../../../config/profile.js";
import {
  ehGrupoFutGamer,
  formatarEdicaoJornalFutGamer,
  ultimaEdicaoJornalFutGamer,
} from "../../../services/futgamer.js";

export default {
  name: "jornal-futgamer",
  modules: ["gamer", "futebol"],
  description: "Última edição do Jornal FutGamer (top da semana e aniversariantes)",
  commands: ["jornalfutgamer", "jornal-futgamer"],
  usage: `${PREFIX}jornalfutgamer`,
  handle: async ({ remoteJid, sendReply }) => {
    const isGroup = remoteJid?.endsWith("@g.us");
    const instanciaClub = ["tudo", "club", "tudo-fallback-erro"].includes(ACTIVE_PROFILE.id);
    if (isGroup && instanciaClub && !ehGrupoFutGamer(remoteJid)) {
      await sendReply("🗞️ O Jornal FutGamer sai nas salas da *FutGamer* e no meu PV. 🎮⚽");
      return;
    }
    const edicao = ultimaEdicaoJornalFutGamer();
    if (!edicao) {
      await sendReply(
        "🗞️ *Jornal FutGamer* ainda não estreou: ele só sai com dado real das salas (top da semana/aniversariantes). Conversa nas salas FutGamer e cadastra teu perfil com *!jogador*! 🎮",
      );
      return;
    }
    await sendReply(formatarEdicaoJornalFutGamer(edicao));
  },
};
