import { ASSETS_DIR, PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { getProfileImageData } from "../../services/baileys.js";
import { getCreatorProfile } from "../../services/creatorProfiles.js";
import { lerAtividadeMembros } from "../../services/groupActivityTracker.js";
import { isGroup, onlyNumbers } from "../../utils/index.js";
import { errorLog } from "../../utils/logger.js";

function getPatente(totalMensagens) {
  if (totalMensagens >= 1000) return "👑 Lenda do Club";
  if (totalMensagens >= 500) return "🔥 VIP Ouro";
  if (totalMensagens >= 200) return "💎 Veterano(a)";
  if (totalMensagens >= 80) return "⚡ Super Ativo(a)";
  if (totalMensagens >= 20) return "✨ Participativo(a)";
  return "👀 Novato(a) / Observador(a)";
}

export default {
  name: "perfil",
  description:
    "Mostra a ficha de criador e estatísticas de atividade do usuário no grupo",
  commands: ["perfil", "profile", "rank"],
  usage: `${PREFIX}perfil ou ${PREFIX}perfil @usuario`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    socket,
    remoteJid,
    userLid,
    mentions: incomingMentions,
    sendErrorReply,
    sendWaitReply,
    sendSuccessReact,
  }) => {
    if (!isGroup(remoteJid)) {
      throw new InvalidParameterError(
        "Este comando só pode ser usado em grupo."
      );
    }

    const targetLid =
      incomingMentions?.[0] ||
      (args[0] ? `${onlyNumbers(args[0])}@lid` : userLid);
    const targetDigits = onlyNumbers(targetLid);

    await sendWaitReply("Carregando perfil...");

    try {
      let profilePicUrl;
      let userRole = "Membro";

      try {
        const { profileImage } = await getProfileImageData(socket, targetLid);
        profilePicUrl = profileImage || `${ASSETS_DIR}/images/default-user.png`;
      } catch (error) {
        errorLog(
          `Erro ao tentar pegar dados do usuário ${targetLid}: ${JSON.stringify(
            error,
            null,
            2
          )}`
        );
        profilePicUrl = `${ASSETS_DIR}/images/default-user.png`;
      }

      const groupMetadata = await socket.groupMetadata(remoteJid);
      const participant = groupMetadata.participants.find(
        (p) => p.id === targetLid || onlyNumbers(p.id) === targetDigits
      );

      if (participant?.admin) {
        userRole = "Administrador";
      }

      const atividade = lerAtividadeMembros();
      const reg = atividade[targetDigits] || null;
      const total = reg?.totalMensagens || 0;
      const semana = reg?.mensagensSemana || 0;
      const hoje = reg?.mensagensDia || 0;
      const status =
        reg?.statusClassificado === "ativo" ? "🟢 Ativo" : "👀 Observador";
      const patente = getPatente(total);

      const ficha = getCreatorProfile(targetDigits);
      const blocoFicha = ficha
        ? `\n✨ *FICHA NO CLUB:*\n` +
          `• Nome: *${ficha.nomeArtistico}*\n` +
          `• Pronomes: *${ficha.pronomes}*\n` +
          `• Cidade/UF: *${ficha.cidade}*\n` +
          `• Perfil/Nicho: *${ficha.nicho}*\n` +
          `• Interesses/Plataformas: *${ficha.plataformas}*\n` +
          `• PV: *${ficha.pv || "Com permissão 🔒"}*\n` +
          `• Encontros/Collabs: *${ficha.collab ? "Aberto ✅" : "Fechado ❌"}*\n`
        : `\n_Sem ficha cadastrada. Use *${PREFIX}setperfil* para criar a sua!_\n`;

      const mensagem = `👤 *PERFIL & ATIVIDADE*

🏷️ *Membro:* @${targetLid.split("@")[0]}
🎖️ *Cargo:* ${userRole}
🏆 *Patente:* ${patente}
📡 *Nível:* ${status}
${blocoFicha}
📊 *Estatísticas no Grupo:*
• Hoje: *${hoje}* msg(s)
• Semana: *${semana}* msg(s)
• Total registrado: *${total}* msg(s)`;

      await sendSuccessReact();

      await socket.sendMessage(remoteJid, {
        image: { url: profilePicUrl },
        caption: mensagem,
        mentions: [targetLid],
      });
    } catch (error) {
      console.error(error);
      sendErrorReply("Ocorreu um erro ao tentar verificar o perfil.");
    }
  },
};
