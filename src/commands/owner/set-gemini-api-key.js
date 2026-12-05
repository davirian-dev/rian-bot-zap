import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { setGeminiApiKey } from "../../utils/database.js";

export default {
  name: "set-gemini-api-key",
  description: "Configura a chave da API do Google Gemini no bot",
  commands: ["set-gemini-api-key", "set-gemini-key"],
  usage: `${PREFIX}set-gemini-api-key <chave>`,
  handle: async ({ args, fullArgs, prefix, sendSuccessReply }) => {
    const key = String(fullArgs || args[0] || "").trim();
    const p = prefix || PREFIX;

    if (!key) {
      throw new InvalidParameterError(
        `Informe a chave da API! Exemplo: ${p}set-gemini-api-key AIza...`
      );
    }

    setGeminiApiKey(key);

    await sendSuccessReply(
      "Chave da API do Google Gemini salva com sucesso! Agora use `!ia on` no grupo para ativar."
    );
  },
};
