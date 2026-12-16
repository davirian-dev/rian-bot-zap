import path from "node:path";
import { ASSETS_DIR, BOT_NAME, PREFIX } from "../../config.js";
import { getPrefix } from "../../utils/database.js";
import { readMore } from "../../utils/index.js";

export function menuIaMessage(groupJid) {
  const p = getPrefix(groupJid);

  return `╭━━⪩ 🤖 INTELIGÊNCIA ARTIFICIAL & VOZES ⪨━━${readMore()}
▢
▢ • ${BOT_NAME}
▢ • Chat IA, Criação de Imagens & Áudio
▢
╰━━─「🤖」─━━

╭━━⪩ 💬 CHAT & ANÁLISE DE IMAGENS ⪨━━
▢
▢ • ${p}gemini [pergunta] ➔ IA Google Gemini
▢ • ${p}gpt-5-mini [pergunta] ➔ IA rápida e conversacional
▢ • ${p}gpt6 [pergunta] ➔ GPT-6 Luna (texto + imagem)
▢ • ${p}gpt56luna [pergunta] ➔ GPT-5.6 Luna (texto + imagem)
▢ • ${p}claude [pergunta] ➔ Claude Haiku 5.5 (texto + imagem)
▢ • ${p}deepseek [pergunta] ➔ Conversa profunda com DeepSeek V4
▢ • ${p}deepseek41 [pergunta] ➔ DeepSeek V4.1 Flash (texto + imagem)
▢ • ${p}glm [pergunta] ➔ GLM 5.3 Flash (texto + imagem)
▢ • ${p}qwen [pergunta] ➔ Qwen 3.8 Flash (texto + imagem)
▢ • ${p}qwen37 [pergunta] ➔ Qwen 3.7 Flash (texto + imagem)
▢
╰━━─「💬」─━━

╭━━⪩ 🎨 IMAGENS & UTILIDADES COM IA ⪨━━
▢
▢ • ${p}flux [descrição] ➔ Cria imagens por IA (Flux)
▢ • ${p}recraft [descrição] ➔ Cria imagens (Recraft V4.1 Flash)
▢ • ${p}hyimage [descrição] ➔ Cria imagens 1K (Tencent Hy Image 3.5)
▢ • ${p}ia-sticker [descrição] ➔ Cria figurinhas exclusivas por IA
▢ • ${p}transcrever ➔ Responda um áudio para transcrever em texto
▢ • ${p}resumo ➔ Resume em tópicos as últimas conversas do grupo
▢ • ${p}ia-esquecer ➔ Apaga sua ficha de memória da IA no grupo
▢ • ${p}faq ➔ Perguntas frequentes do grupo/negócio
▢ • ${p}comprovante ➔ Lê comprovante de Pix (responda a imagem)
▢ • ${p}ia local status ➔ IA própria do bot (em preparação)
▢
╰━━─「✨」─━━

╭━━⪩ 🎙️ VOZES & ÁUDIO POR IA ⪨━━
▢
▢ • ${p}tts [texto] ➔ Transforma texto em áudio de voz
▢ • ${p}vozes ➔ Lista todas as vozes de famosos disponíveis
▢ • ${p}vozlula [texto] ➔ Áudio com voz de IA do Lula
▢ • ${p}vozbolsonaro [texto] ➔ Áudio com voz de IA do Bolsonaro
▢ • ${p}vozneymar [texto] ➔ Áudio com voz de IA do Neymar
▢ • ${p}vozgoku [texto] ➔ Áudio com voz de IA do Goku
▢ • ${p}vozisabela [texto] ➔ Áudio com voz de IA da Isabela
▢ • ${p}vozcapitao [texto] ➔ Áudio com voz de IA do Capitão Nascimento
▢
╰━━─「🎙️」─━━

👉 Voltar ao início: *${p}menu* | Clube: *${p}menuclube* | Jogos: *${p}jogos* | Mídias: *${p}menumidias*`;
}

export default {
  name: "menuia",
  description: "Aba completa de Inteligência Artificial: chats, imagens, transcrição e vozes",
  commands: ["menuia", "ias"],
  usage: `${PREFIX}menuia`,
  handle: async ({ remoteJid, sendSuccessReact, sendImageFromFile }) => {
    await sendSuccessReact();
    await sendImageFromFile(
      path.join(ASSETS_DIR, "images", "takeshi-bot.png"),
      `\n\n${menuIaMessage(remoteJid)}`
    );
  },
};
