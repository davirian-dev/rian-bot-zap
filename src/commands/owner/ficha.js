import { PREFIX } from "../../config.js";
import { saveCreatorProfile } from "../../services/creatorProfiles.js";
import {
  detectFreeOrderProfile,
  formatSituacaoCasal,
  syncPerfilParaSite,
} from "../member/setperfil.js";
import { onlyNumbers } from "../../utils/index.js";

/**
 * Moderação: cria/edita a ficha (!setperfil) de um membro que não conseguiu
 * preencher sozinho. Uso: !ficha @membro Nome, Casal, Salvador/BA, PV liberado
 * Se for casal e o par estiver no grupo, marque o par também (segundo @).
 */
export default {
  name: "ficha",
  description:
    "Moderação: cria/edita a ficha de um membro marcando ele com @ (para quem não conseguiu usar o !setperfil)",
  commands: ["ficha", "fichamembro"],
  usage: `${PREFIX}ficha @membro Nome, Casal, Salvador/BA, PV liberado\n\nMarque o membro com @ e depois os dados igual ao !setperfil. Se for casal e o par estiver no grupo, marque o par também. Casal sem o par no grupo: use "Casal sem esposa" ou "Casal sem marido".`,
  handle: async ({ socket, remoteJid, fullArgs, webMessage, sendErrorReply, sendSuccessReply }) => {
    const mentioned =
      webMessage?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    let raw = String(fullArgs || "").replace(/@\d+/g, "").trim();
    let targetJid = mentioned[0] || "";

    // Sem @: aceita número de telefone no início (!ficha 71999999999 Nome, Casal...)
    if (!targetJid) {
      const phoneMatch = raw.match(/^(\+?\d[\d\s()-]{9,})\s+/);
      const digits = phoneMatch ? onlyNumbers(phoneMatch[1]) : "";
      if (digits.length >= 10) {
        const full = digits.length <= 11 ? `55${digits}` : digits;
        targetJid = `${full}@s.whatsapp.net`;
        raw = raw.slice(phoneMatch[0].length).trim();
      }
    }

    // No PV com a pessoa, o alvo é ela mesma (!ficha Nome, Casal...)
    if (!targetJid && remoteJid && !remoteJid.endsWith("@g.us")) {
      targetJid = remoteJid;
    }

    if (!targetJid) {
      return await sendErrorReply(
        `Marque o membro com @, informe o número dele, ou use o comando no PV da pessoa.\n\nExemplo:\n*${PREFIX}ficha @membro Nome, Casal, Salvador/BA, PV liberado*`
      );
    }

    const targetDigits = onlyNumbers(targetJid);

    if (!raw) {
      return await sendErrorReply(
        `Faltaram os dados da ficha depois da marcação.\n\nExemplo:\n*${PREFIX}ficha @membro Nome, Casal, Salvador/BA, PV liberado*`
      );
    }

    const parts = (
      raw.includes("|") ? raw.split("|") : raw.includes(",") ? raw.split(",") : raw.split(/\r?\n/)
    )
      .map((item) => item.trim())
      .filter(Boolean);

    // Segundo @ (se houver) é o cônjuge
    const fakeMsg = {
      message: {
        extendedTextMessage: {
          contextInfo: { mentionedJid: mentioned.slice(1) },
        },
      },
    };
    const quick = detectFreeOrderProfile(parts, raw, fakeMsg);

    if (!quick) {
      return await sendErrorReply(
        `Não entendi os dados. Precisa pelo menos *Nome* e *Tipo* (Casal, Casal sem esposa, Casal sem marido, Trisal, Solteira ou Solteiro), separados por vírgula.\n\nExemplo:\n*${PREFIX}ficha @membro Nome, Casal, Salvador/BA, PV liberado*`
      );
    }

    const nomeFinal = quick.nome || `Membro (${targetDigits.slice(-4)})`;
    const saved = saveCreatorProfile(targetDigits, {
      jid: targetJid,
      nomeArtistico: nomeFinal,
      categoria: quick.categoria,
      situacaoCasal: quick.situacaoCasal,
      conjugeJid: quick.conjugeJid || "",
      papelClub: quick.papelClub,
      isCriador: quick.isCriador,
      isLiberal: quick.isLiberal,
      nicho: `${quick.categoria} • ${quick.papelClub}`,
      pronomes: quick.pronomes,
      cidade: quick.cidade,
      extras: quick.extras || "",
      plataformas: quick.extras || quick.papelClub,
      pv: quick.pv,
      collab: quick.isCriador || quick.pv === "Liberado 🔓",
    });

    await syncPerfilParaSite(targetDigits, saved).catch(() => false);

    const situacaoLinha = formatSituacaoCasal(quick.situacaoCasal);
    const card =
      `✅ *Ficha criada pela moderação!*\n\n` +
      `👤 *Nome:* ${saved.nomeArtistico}\n` +
      `🏷️ *Tipo:* ${saved.categoria}\n` +
      (situacaoLinha ? `💑 *Casal no grupo:* ${situacaoLinha}\n` : "") +
      `🎭 *Atuação:* ${saved.papelClub}\n` +
      `💬 *PV:* ${saved.pv}\n` +
      (saved.extras ? `✨ *Sobre / Extras:* ${saved.extras}\n` : "") +
      `\n_Veja os perfis do grupo com *${PREFIX}perfis*._`;

    await sendSuccessReply(card);

    // Avisa o membro no PV que a ficha foi criada (se já não estiver no PV dele)
    if (remoteJid === targetJid) return;
    try {
      await socket.sendMessage(targetJid, {
        text:
          `Oi! A moderação criou sua ficha no Club Casalzaum pra você 😊\n\n${card}\n\n` +
          `Se quiser mudar algo, é só mandar *${PREFIX}setperfil* com os dados novos, no grupo ou aqui no PV.`,
      });
    } catch (_) {}
  },
};
