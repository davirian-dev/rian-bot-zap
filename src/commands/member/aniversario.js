import { PREFIX } from "../../config.js";
import { onlyNumbers } from "../../utils/index.js";
import {
  parseNascimento,
  formatarNascimento,
  salvarAniversario,
} from "../../services/aniversarioService.js";

export default {
  name: "aniversario",
  description: "Cadastra sua data de nascimento para os aniversariantes do Club",
  commands: ["aniversario", "aniversário", "nascimento", "meuaniversario"],
  usage: `${PREFIX}aniversario 15/03/1990`,
  handle: async ({ fullArgs, args, userLid, sendErrorReply, sendSuccessReply }) => {
    const texto = (fullArgs || args.join(" ") || "").trim();
    const nascimento = parseNascimento(texto);
    if (!nascimento) {
      return await sendErrorReply(
        `🎂 *Aniversário do Club*\n\nManda assim: *${PREFIX}aniversario 15/03/1990*\n_(o ano é opcional: ${PREFIX}aniversario 15/03)_`
      );
    }
    const userDigits = onlyNumbers(userLid);
    const saved = salvarAniversario(userDigits, userLid, nascimento);
    const nome = saved?.nomeArtistico ? `, *${saved.nomeArtistico}*` : "";
    return await sendSuccessReply(
      `🎂 Aniversário salvo${nome}: *${formatarNascimento(nascimento)}* ✅\n\nNo seu dia você aparece nos aniversariantes do Jornal do Club! 🥂`
    );
  },
};
