import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { chavePessoaIa, esquecerPessoaIa } from "../../services/groupAi.js";

export default {
  name: "ia-esquecer",
  description: "Apaga sua ficha de memória salva pela IA neste grupo",
  commands: ["ia-esquecer", "esquecer-ia"],
  usage: `${PREFIX}ia-esquecer`,
  handle: async ({
    isGroup,
    remoteJid,
    userLid,
    webMessage,
    sendSuccessReply,
    sendReply,
  }) => {
    if (!isGroup) {
      throw new InvalidParameterError("Este comando só funciona em grupos!");
    }

    const chave = chavePessoaIa(webMessage, remoteJid, userLid);

    if (!chave || !esquecerPessoaIa(chave)) {
      await sendReply("Não tinha nenhuma memória salva sobre você neste grupo.");
      return;
    }

    await sendSuccessReply("Pronto! Apaguei sua memória salva neste grupo.");
  },
};
