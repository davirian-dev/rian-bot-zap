import { PREFIX } from "../../../config.js";
import { InvalidParameterError } from "../../../errors/index.js";
import { specialTts } from "../../../services/spider-x-api.js";

const VOZES_DISPONIVEIS = {
  lula: ["lula", "luiz", "petista"],
  bolsonaro: ["bolsonaro", "mito", "jair"],
  neymar: ["neymar", "ney", "menino-ney"],
  "capitao-nascimento": ["capitao-nascimento", "capitao", "nascimento", "bope"],
  goku: ["goku", "kakaroto"],
  isabela: ["isabela", "isa"],
};

export default {
  name: "voz-famoso",
  description: "Gera áudio de voz de famoso com inteligência artificial.",
  commands: ["vozfamoso", "famosovoz", "vozes"],
  usage: `${PREFIX}vozfamoso <lula|bolsonaro|neymar|capitao|goku|isabela> <texto>`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    fullArgs,
    sendWaitReply,
    sendSuccessReact,
    sendAudioFromURL,
    sendReply,
    prefix,
  }) => {
    const currentPrefix = prefix || PREFIX;

    if (!args.length || args[0].toLowerCase() === "ajuda" || args[0].toLowerCase() === "lista") {
      return sendReply(
        `🎙️ *Vozes de Famosos Disponíveis:*\n\n` +
          `• *${currentPrefix}vozlula <texto>*\n` +
          `• *${currentPrefix}vozbolsonaro <texto>*\n` +
          `• *${currentPrefix}vozneymar <texto>*\n` +
          `• *${currentPrefix}voznascimento <texto>* (Capitão Nascimento)\n` +
          `• *${currentPrefix}vozgoku <texto>*\n` +
          `• *${currentPrefix}vozisabela <texto>*\n` +
          `• *${currentPrefix}vozfamoso <voz> <texto>*\n\n` +
          `💡 *Exemplo:* \n` +
          `${currentPrefix}voznascimento Pede pra sair, zero um!\n` +
          `${currentPrefix}vozgoku Oi, eu sou o Goku!`,
      );
    }

    const requestedVoice = args[0].toLowerCase();
    let selectedVoice = null;

    for (const [voiceKey, aliases] of Object.entries(VOZES_DISPONIVEIS)) {
      if (aliases.includes(requestedVoice)) {
        selectedVoice = voiceKey;
        break;
      }
    }

    if (!selectedVoice) {
      const lista = Object.keys(VOZES_DISPONIVEIS).join(", ");
      throw new InvalidParameterError(
        `Voz não encontrada!\n\nVozes disponíveis: *${lista}*.\nExemplo: ${currentPrefix}vozfamoso neymar Fala rapaziada!`,
      );
    }

    // Pega o restante da mensagem após o nome da voz
    const text = fullArgs.slice(args[0].length).trim();

    if (!text) {
      throw new InvalidParameterError(
        `Informe o texto a ser falado!\nExemplo: ${currentPrefix}vozfamoso ${selectedVoice} Olá a todos!`,
      );
    }

    if (text.length > 512) {
      throw new InvalidParameterError(
        "O texto deve ter no máximo 512 caracteres.",
      );
    }

    await sendWaitReply("Gerando áudio...");

    const audioUrl = await specialTts(text, selectedVoice);

    await sendSuccessReact();
    await sendAudioFromURL(audioUrl, true);
  },
};
