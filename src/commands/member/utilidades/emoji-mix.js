import { PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { fetchEmojiMixSticker } from "../../../services/emojiMix.js";
import { removeFileIfExists } from "../../../utils/index.js";

function extractTwoEmojis(text) {
  const cleaned = String(text || "").trim();
  if (!cleaned) return null;

  // Divide por "+" ou espaço primeiro
  const parts = cleaned
    .split(/[\s+]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return [parts[0], parts[1]];
  }

  // Se vierem colados (ex: "🔥😈"), segmenta por grafema
  const segmenter = new Intl.Segmenter("pt", { granularity: "grapheme" });
  const graphemes = [...segmenter.segment(cleaned)]
    .map((s) => s.segment.trim())
    .filter(Boolean);

  if (graphemes.length >= 2) {
    return [graphemes[0], graphemes[1]];
  }

  return null;
}

export default {
  name: "emoji-mix",
  description: "Combina dois emojis via Google Emoji Kitchen e envia como figurinha",
  commands: ["mix", "emojimix", "emoji-mix"],
  usage: `${PREFIX}mix 🔥+😈`,
  /**
   * @param {CommandHandleProps} props
   * @returns {Promise<void>}
   */
  handle: async ({
    fullArgs,
    prefix,
    sendWaitReact,
    sendSuccessReact,
    sendStickerFromFile,
    sendErrorReply,
  }) => {
    const p = prefix || PREFIX;
    const pair = extractTwoEmojis(fullArgs);

    if (!pair) {
      throw new InvalidParameterError(
        `Envie 2 emojis para misturar!\nExemplo: *${p}mix 🔥+😈* ou *${p}mix 😎 ❤️*`,
      );
    }

    await sendWaitReact();

    let webpPath = null;
    try {
      webpPath = await fetchEmojiMixSticker(pair[0], pair[1]);
      await sendSuccessReact();
      await sendStickerFromFile(webpPath, true);
    } catch (err) {
      await sendErrorReply(err?.message || "Não foi possível misturar esses emojis.");
    } finally {
      if (webpPath) removeFileIfExists(webpPath);
    }
  },
};
