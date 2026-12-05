import { PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import {
  AUDIO_EFFECTS,
  applyAudioEffect,
} from "../../../services/audioEffects.js";
import { getRandomName, removeFileIfExists } from "../../../utils/index.js";

const ALIAS_TO_KEY = new Map();
for (const [key, cfg] of Object.entries(AUDIO_EFFECTS)) {
  for (const alias of cfg.aliases) {
    ALIAS_TO_KEY.set(alias, key);
  }
}

const ALL_COMMANDS = ["efeitos-audio", "efeitosaudio", "fxaudio", ...ALIAS_TO_KEY.keys()];

export default {
  name: "efeitos-audio",
  description: "Aplica 8 efeitos de áudio respondendo qualquer áudio/nota de voz",
  commands: ALL_COMMANDS,
  usage: `${PREFIX}esquilo (respondendo um áudio) ou ${PREFIX}efeitos-audio`,
  /**
   * @param {CommandHandleProps} props
   * @returns {Promise<void>}
   */
  handle: async ({
    commandName,
    prefix,
    isAudio,
    webMessage,
    downloadAudio,
    sendAudioFromFile,
    sendReply,
    sendWaitReact,
    sendSuccessReact,
    sendErrorReply,
  }) => {
    const p = prefix || PREFIX;
    const cmd = String(commandName || "").trim().toLowerCase();

    if (cmd === "efeitos-audio" || cmd === "efeitosaudio" || cmd === "fxaudio") {
      const lista = Object.entries(AUDIO_EFFECTS)
        .map(([, cfg]) => `• ${p}${cfg.aliases[0]} ➔ ${cfg.label}`)
        .join("\n");
      await sendReply(
        `🎛️ *8 EFEITOS DE ÁUDIO*\n\n` +
          `Responda qualquer áudio ou nota de voz com um dos comandos:\n\n` +
          `${lista}`,
      );
      return;
    }

    const effectKey = ALIAS_TO_KEY.get(cmd);
    if (!effectKey) {
      throw new InvalidParameterError(
        `Efeito inválido! Use ${p}efeitos-audio para ver os 8 efeitos disponíveis.`,
      );
    }

    if (!isAudio) {
      throw new InvalidParameterError(
        `Responda um áudio ou nota de voz com *${p}${cmd}*!`,
      );
    }

    await sendWaitReact();

    let inputPath = null;
    let outputPath = null;

    try {
      inputPath = await downloadAudio(webMessage, getRandomName());
      outputPath = await applyAudioEffect(inputPath, effectKey);
      await sendSuccessReact();
      await sendAudioFromFile(outputPath, true, true);
    } catch (err) {
      await sendErrorReply(
        `Erro ao aplicar efeito de áudio: ${err?.message || "falha no ffmpeg"}`,
      );
    } finally {
      if (inputPath) removeFileIfExists(inputPath);
      if (outputPath) removeFileIfExists(outputPath);
    }
  },
};
