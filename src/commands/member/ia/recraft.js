import { PREFIX } from "../../../config.js";
import { imageAIModel } from "../../../services/spider-x-api.js";

export default {
  name: "recraft",
  description: "Cria uma imagem usando a IA Recraft V4.1 Flash",
  commands: ["recraft", "recraft1", "recraft-flash"],
  usage: `${PREFIX}recraft descrição`,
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

    await sendWaitReply("gerando imagem com Recraft V4.1 Flash...");

    const data = await imageAIModel("recraft-v4-1-flash", fullArgs);

    if (!data?.image) {
      return sendWarningReply(
        "Não foi possível gerar a imagem! Tente novamente mais tarde."
      );
    }

    await sendSuccessReact();
    await sendImageFromURL(data.image);
  },
};
