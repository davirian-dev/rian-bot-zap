import { PREFIX } from "../../../config.js";
import { imageAIModel } from "../../../services/spider-x-api.js";

export default {
  name: "recraft-v2",
  description: "Cria uma imagem 1K usando a IA Recraft V4.1 Flash V2",
  commands: ["recraft2", "recraftv2", "recraft-v2"],
  usage: `${PREFIX}recraft2 descrição`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    sendWaitReply,
    sendWarningReply,
    sendImageFromURL,
    sendSuccessReact,
    fullArgs,
  }) => {
    if (!args[0]) {
      return sendWarningReply(
        "Você precisa fornecer uma descrição para a imagem."
      );
    }

    await sendWaitReply("gerando imagem com Recraft V4.1 Flash V2...");

    const data = await imageAIModel("recraft-v4-1-flash-v2", fullArgs);

    if (!data?.image) {
      return sendWarningReply(
        "Não foi possível gerar a imagem! Tente novamente mais tarde."
      );
    }

    await sendSuccessReact();
    await sendImageFromURL(data.image);
  },
};
