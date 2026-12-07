import { PREFIX } from "../../config.js";
import { CLUB_CATALOG } from "../../config/clubCatalog.js";
import { recordMessage } from "../../services/aiChatbot.js";
import {
  atualizarStatusLead,
  obterLeadPorTelefone,
} from "../../services/leadCaptor.js";
import { infoLog } from "../../utils/logger.js";

export default {
  name: "aprovar-comunidade",
  description:
    "Aprova e libera o acesso direto à Comunidade / Grupo Principal do Club Casalzaum (exclusivo do dono)",
  commands: [
    "aprovar-comunidade",
    "aprovarcomunidade",
    "aprovar-principal",
    "aprovarprincipal",
    "liberar-comunidade",
    "liberarcomunidade",
  ],
  usage: `${PREFIX}aprovar-comunidade (no PV, com número ou respondendo @membro)`,

  handle: async ({
    args,
    isReply,
    replyLid,
    remoteJid,
    socket,
    sendReply,
    sendReact,
  }) => {
    await sendReact("👑");

    const isGroup = Boolean(remoteJid?.endsWith("@g.us"));
    let targetJid = remoteJid;

    if (isGroup) {
      targetJid = isReply
        ? replyLid
        : args[0] && args[0].includes("@")
          ? args[0]
          : "";
    } else if (args[0]) {
      const argClean = args[0].replace(/[^0-9]/g, "");
      if (args[0].includes("@")) {
        targetJid = args[0];
      } else if (argClean.length >= 8) {
        const foundLead = obterLeadPorTelefone(argClean);
        targetJid = foundLead?.jid || `${argClean}@s.whatsapp.net`;
      }
    }

    const lead =
      obterLeadPorTelefone(targetJid) ||
      (!isGroup && targetJid === remoteJid
        ? obterLeadPorTelefone(remoteJid)
        : null);
    const nomeLead = lead?.nome || "Membro";

    const linkComunidade = CLUB_CATALOG.links.comunidadeWhatsApp;
    const linkTelegram = CLUB_CATALOG.links.portariaTelegram;

    const mensagem =
`👑 *ACESSO À COMUNIDADE OFICIAL LIBERADO!* 🎉🥂

Parabéns, ${nomeLead}! Seu acesso à *Comunidade / Grupo Principal do Club Casalzaum* foi aprovado oficialmente pelo Davi!

📲 *SEU LINK DE ACESSO À COMUNIDADE:*
🌐 *Comunidade Oficial no WhatsApp (Grupo Principal + Subgrupos):*
👉 ${linkComunidade}

✈️ *Telegram VIP Oficial:*
👉 ${linkTelegram}

📌 *COMO ENTRAR NOS SUBGRUPOS:*
Ao entrar na Comunidade pelo link acima, você consegue ver os subgrupos disponíveis (Geral, Casais & Solteiras, 40+ Liberal, Salvador & Região, Festas & Eventos, Contos Eróticos, Só Elas, etc.) e pedir acesso aos que combinam com o seu perfil.

⚠️ *REGRAS DE OURO:*
• Proibido chamar membros no privado sem permissão explícita no grupo (\`${PREFIX}pv\`).
• Sigilo absoluto: proibido prints, vazamentos ou expor identidade de membros.
• Respeito e consentimento sempre.

📚 *Guias úteis:* \`${PREFIX}regras\` | \`${PREFIX}pv\` | \`${PREFIX}meioliberal\` | \`${PREFIX}privacidade\`

Sejam muito bem-vindos à Comunidade! Qualquer coisa, estamos por aqui. 🔥`;

    if (targetJid) {
      try {
        atualizarStatusLead(targetJid, "Comunidade Liberada", {
          linkEnviado: true,
          verificacaoRecebida: true,
          aprovadoManual: true,
          aprovadoEm: new Date().toISOString(),
        });
        infoLog(
          `[AprovarComunidade] Lead ${targetJid} marcado como Comunidade Liberada.`,
        );
      } catch (e) {
        infoLog(`[AprovarComunidade] Aviso ao atualizar lead: ${e.message}`);
      }

      try {
        recordMessage(targetJid, "assistant", mensagem);
        recordMessage(
          targetJid,
          "system",
          "O usuário já foi aprovado diretamente na Comunidade Oficial / Grupo Principal pelo Davi e já recebeu o link oficial acima.",
        );
      } catch (_) {}
    }

    if (!isGroup && targetJid && targetJid !== remoteJid) {
      await socket.sendMessage(targetJid, { text: mensagem });
      await sendReply(
        `✅ Link da Comunidade enviado com sucesso para *${nomeLead}* (${targetJid.replace(/@.*/, "")})!`,
      );
      return;
    }

    const mentions = isGroup && targetJid ? [targetJid] : [];
    await sendReply(mensagem, mentions);
  },
};
