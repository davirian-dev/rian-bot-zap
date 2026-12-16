import { PREFIX } from "../../../config.js";
import { DangerError, InvalidParameterError } from "../../../errors/index.js";
import { horoscope } from "../../../services/spider-x-api.js";

export default {
  name: "horoscopo",
  description: "Consulta o horóscopo diário atualizado com imagem pela Spider X API",
  commands: ["horoscopo", "horóscopo"],
  usage: `${PREFIX}horoscopo <signo>`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    fullArgs,
    sendWaitReact,
    sendSuccessReact,
    sendImageFromURL,
    sendReply,
    prefix,
  }) => {
    const currentPrefix = prefix || PREFIX;
    const sign = fullArgs?.trim();

    if (!sign) {
      throw new InvalidParameterError(
        `Informe seu signo!\n\nExemplo: ${currentPrefix}horoscopo escorpião\nSignos: Áries, Touro, Gêmeos, Câncer, Leão, Virgem, Libra, Escorpião, Sagitário, Capricórnio, Aquário, Peixes.`
      );
    }

    await sendWaitReact();

    const data = await horoscope(sign);

    if (!data?.image && !data?.text) {
      throw new DangerError("A API não retornou a imagem e o texto da previsão. Tenta de novo em instantes.");
    }
    await sendSuccessReact();
    if (data?.image) {
      await sendImageFromURL(data.image, data.text || "");
    } else if (data?.text) {
      await sendReply(data.text);
    }
  },
};
