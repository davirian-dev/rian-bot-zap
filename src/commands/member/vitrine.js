import { PREFIX } from "../../config.js";

export default {
  name: "vitrine",
  description: "Abre a Vitrine Relâmpago ou publica seu teaser/prévia formatado para gerar collabs e reações",
  commands: ["vitrine", "teaser", "vitrinerelampago"],
  usage: `${PREFIX}vitrine [seu teaser / nicho / @]`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, userLid, pushName, sendReply, sendReact }) => {
    const teaser = (fullArgs || "").trim();

    if (!teaser) {
      await sendReact("✨");
      return sendReply(
        `✨ *VITRINE RELÂMPAGO ABERTA — CLUB CASALZAUM* 🔥🎬\n\n` +
        `Chegou a hora de aquecer o networking e divulgar seu trabalho no grupo!\n\n` +
        `📌 *Regras rápidas:*\n` +
        `• Mande *1 frase provocante* ou uma *prévia censurada* do seu conteúdo novo.\n` +
        `• Para aparecer no card oficial, digite:\n` +
        `  *${PREFIX}vitrine [sua frase / nicho / @]*\n\n` +
        `💬 *Como interagir (reaja nos favoritos):*\n` +
        `🔥 = Curti demais!\n` +
        `🎬 = Topo collab / parceria!\n` +
        `👀 = Quero ver mais no VIP!\n\n` +
        `_Bora movimentar! Quem abre os trabalhos?_ 🥂`
      );
    }

    await sendReact("🔥");
    const autor = userLid ? `@${userLid.split(":")[0].split("@")[0]}` : pushName || "Criador(a)";

    return sendReply(
      `✨ *VITRINE RELÂMPAGO — TEASER DE CRIADOR* 🎬🔥\n\n` +
      `👤 *Perfil:* ${autor}\n\n` +
      `💬 _"${teaser}"_\n\n` +
      `👇 *Reaja nesta mensagem:*\n` +
      `🔥 Curti  |  🎬 Topo Collab  |  👀 Quero ver mais`,
      userLid ? [userLid] : []
    );
  }
};
