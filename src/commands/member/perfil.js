import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { getProfileImageData } from "../../services/profile.js";
import {
  getCreatorProfile,
  searchCreatorProfiles,
} from "../../services/creatorProfiles.js";
import { lerAtividadeMembros } from "../../services/groupActivityTracker.js";
import { isGroup, onlyNumbers } from "../../utils/index.js";
import { detectImageMimetype } from "../../services/imageOptimizer.js";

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
    fullArgs,
    isReply,
    replyJid,
    socket,
    remoteJid,
    userLid,
    mentions: incomingMentions,
    sendErrorReply,
    sendWaitReply,
    sendSuccessReact,
    sendText,
  }) => {
    if (!isGroup(remoteJid)) {
      throw new InvalidParameterError(
        "Este comando só pode ser usado em grupo."
      );
    }

    let targetLid = userLid;
    if (incomingMentions?.[0]) {
      targetLid = incomingMentions[0];
    } else if (isReply && replyJid) {
      targetLid = replyJid;
    } else if (args[0]) {
      const argDigits = onlyNumbers(args[0]);
      if (argDigits.length >= 8) {
        targetLid = `${argDigits}@lid`;
      } else {
        const query = (fullArgs || args.join(" ")).trim();
        const matches = searchCreatorProfiles(query);
        if (matches.length === 0) {
          return await sendErrorReply(
            `Nenhum perfil encontrado para *"${query}"*.\nUse *${PREFIX}perfil @usuario* (marcando) ou *${PREFIX}buscar ${query}*.`
          );
        }
        if (matches.length === 1 && matches[0].jid) {
          targetLid = matches[0].jid;
        } else {
          const shown = matches.slice(0, 10);
          const mentions = shown.map((p) => p.jid).filter(Boolean);
          const lines = shown.map((p, idx) => {
            const tag = p.jid ? `@${p.jid.split("@")[0]}` : p.nomeArtistico;
            return `${idx + 1}. *${p.nomeArtistico}* (${p.pronomes}) — ${tag} | 📍 ${p.cidade} | 💬 PV: ${p.pv || "Com permissão 🔒"}`;
          });
          await sendSuccessReact();
          return await sendText(
            `🔍 *PERFIS ENCONTRADOS PARA "${query.toUpperCase()}" (${matches.length})*\n\n${lines.join("\n")}\n\n_Use *${PREFIX}perfil @usuario* para ver os detalhes completos._`,
            mentions
          );
        }
      }
    }

    const targetDigits = onlyNumbers(targetLid);

    await sendWaitReply("Carregando perfil...");

    try {
      let userRole = "Membro";
      const { buffer: imageBuffer } = await getProfileImageData(socket, targetLid);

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
      const situacaoCasalLabel =
        ficha?.situacaoCasal === "sem_esposa"
          ? "⚠️ Só o marido no grupo (esposa fora)"
          : ficha?.situacaoCasal === "sem_marido"
            ? "⚠️ Só a esposa no grupo (marido fora)"
            : ficha?.situacaoCasal === "ambos_no_grupo"
              ? "Os dois no grupo ✅"
              : "";
      const blocoFicha = ficha
        ? `\n✨ *FICHA NO CLUB:*\n` +
          `• Nome: *${ficha.nomeArtistico}*\n` +
          `• Pronomes: *${ficha.pronomes || "Não informado"}*\n` +
          `• Cidade/UF: *${ficha.cidade || "Não informada"}*\n` +
          (ficha.categoria ? `• Tipo: *${ficha.categoria}*\n` : "") +
          (situacaoCasalLabel ? `• Casal no grupo: *${situacaoCasalLabel}*\n` : "") +
          `• Perfil/Nicho: *${ficha.papelClub || ficha.nicho}*\n` +
          `• Interesses/Plataformas: *${ficha.extras || ficha.plataformas}*\n` +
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

      const mimetype = await detectImageMimetype(imageBuffer, "image/jpeg");

      await socket.sendMessage(remoteJid, {
        image: imageBuffer,
        mimetype,
        caption: mensagem,
        mentions: [targetLid],
      });
    } catch (error) {
      console.error(error);
      sendErrorReply("Ocorreu um erro ao tentar verificar o perfil.");
    }
  },
};
