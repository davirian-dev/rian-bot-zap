import { PREFIX } from "../../config.js";
import { chamarGemini, getGeminiApiKey } from "../../services/gemini.js";
import { montarTranscricaoIa } from "../../services/groupAi.js";
import { chamarIaLocal, iaLocalAtivaNoGrupo } from "../../services/iaLocal.js";

const COOLDOWN_MS = 2 * 60 * 1000;
const ultimoResumoPorGrupo = new Map();

export default {
  name: "resumo",
  description: "Usa IA (Gemini) para resumir em tópicos as últimas mensagens do grupo",
  commands: ["resumo", "resumir", "tldr"],
  usage: `${PREFIX}resumo`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ remoteJid, isGroup, sendReply, sendWaitReact, sendReact, sendWarningReply }) => {
    if (!isGroup) {
      return sendWarningReply("O comando de resumo só funciona dentro de grupos.");
    }

    const usarLocal = iaLocalAtivaNoGrupo(remoteJid);
    if (!usarLocal && !getGeminiApiKey()) {
      return sendWarningReply("A chave da API do Gemini ainda não está configurada neste bot.");
    }

    const agora = Date.now();
    const ultimo = ultimoResumoPorGrupo.get(remoteJid) || 0;
    const restante = Math.ceil((COOLDOWN_MS - (agora - ultimo)) / 1000);
    if (restante > 0) {
      return sendWarningReply(`Aguarde *${restante}s* antes de pedir outro resumo neste grupo.`);
    }

    const transcricao = montarTranscricaoIa(remoteJid);
    if (!transcricao || transcricao.split("\n").filter(Boolean).length < 3) {
      return sendWarningReply(
        "Ainda há poucas mensagens recentes registradas neste grupo para resumir. Conversem um pouco mais e tente novamente!"
      );
    }

    await sendWaitReact();

    try {
      const sistemaResumo =
          "Você é o assistente do grupo no WhatsApp. Faça um resumo claro, divertido e objetivo das últimas mensagens em português do Brasil, organizado em 4 a 6 tópicos curtos com emojis (assuntos principais, decisões/combinados e clima do chat). Não invente informações que não estejam na transcrição.";
      let resumo = null;
      if (usarLocal) {
        try {
          resumo = await chamarIaLocal({
            remoteJid,
            sistema: sistemaResumo,
            usuario: `Resuma as últimas mensagens deste grupo:\n\n${transcricao}`,
            maxTokens: 700,
          });
        } catch {
          resumo = null; // cai pro Gemini abaixo
        }
      }
      if (!resumo) {
        if (!getGeminiApiKey()) throw new Error("IA local indisponível e Gemini sem chave.");
        resumo = await chamarGemini({
        sistema: sistemaResumo,
        contents: [
          {
            role: "user",
            parts: [{ text: `Resuma as últimas mensagens deste grupo:\n\n${transcricao}` }],
          },
        ],
        maxTokens: 700,
        temperature: 0.6,
        });
      }

      ultimoResumoPorGrupo.set(remoteJid, Date.now());
      await sendReact("📝");

      return sendReply(
        `📝 *RESUMO DAS ÚLTIMAS CONVERSAS* 🤖✨\n\n` +
        `${resumo.trim()}\n\n` +
        `_Pronto! Agora você já está por dentro sem precisar ler tudo._ 😉`
      );
    } catch (error) {
      return sendWarningReply(`Não consegui gerar o resumo agora: ${error.message}`);
    }
  },
};
