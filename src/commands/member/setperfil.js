import { PREFIX } from "../../config.js";
import { saveCreatorProfile } from "../../services/creatorProfiles.js";
import { onlyNumbers } from "../../utils/index.js";

function parseCollabFlag(raw) {
  const v = String(raw || "").trim().toLowerCase();
  if (!v) return true;
  if (/^(n|nao|não|fechado|off|0|false)/.test(v)) return false;
  return true;
}

function parsePvStatus(raw) {
  const v = String(raw || "").trim().toLowerCase();
  if (!v) return "Com permissão 🔒";
  if (/^(liberado|aberto|sim|on|livre|pode)/.test(v)) return "Liberado 🔓";
  if (/^(fechado|nao|não|off|bloqueado|proibido)/.test(v)) return "Fechado 🚫";
  return "Com permissão 🔒";
}

export default {
  name: "setperfil",
  description:
    "Cadastra sua ficha fixa no Club (nome, pronomes, cidade/UF, perfil/nicho, interesses/plataformas, PV e collabs)",
  commands: ["setperfil", "criarperfil", "meuperfil"],
  usage: `${PREFIX}setperfil Nome, Pronomes, Cidade/UF, Perfil/Nicho, Interesses/Plataformas, PV (Liberado/Permissão/Fechado), Collab (Sim/Não)

Exemplos:
${PREFIX}setperfil Davi e Mari, ele/ela, Salvador/BA, Casal HM, Festas e encontros, Liberado, Sim
${PREFIX}setperfil Luna, ela/dela, Salvador/BA, Criadora +18, Privacy e X, Permissão, Sim`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    fullArgs,
    userLid,
    pushName,
    sendErrorReply,
    sendSuccessReply,
  }) => {
    const raw = (fullArgs || "").trim();
    if (!raw) {
      return await sendErrorReply(
        `📝 *Como cadastrar sua ficha no Club:*\n\n` +
        `${PREFIX}setperfil Nome, Pronomes, Cidade/UF, Perfil/Nicho, Interesses/Plataformas, PV (Liberado/Permissão/Fechado), Collab (Sim/Não)\n\n` +
        `*Exemplo (Meio Liberal):*\n` +
        `${PREFIX}setperfil Davi e Mari, ele/ela, Salvador/BA, Casal HM, Festas e encontros, Liberado, Sim\n\n` +
        `*Exemplo (Criador +18):*\n` +
        `${PREFIX}setperfil Luna, ela/dela, Salvador/BA, Criadora +18, Privacy e X, Permissão, Sim`
      );
    }

    const parts = (
      raw.includes("|")
        ? raw.split("|")
        : raw.includes(",")
          ? raw.split(",")
          : raw.split(/\r?\n/)
    )
      .map((item) => item.trim())
      .filter(Boolean);

    if (parts.length < 3) {
      return await sendErrorReply(
        `Informe pelo menos *Nome, Pronomes e Cidade/UF* separados por vírgula.\n\n` +
        `*Exemplo:*\n` +
        `${PREFIX}setperfil Luna, ela/dela, Salvador/BA, Solteira, Privacy e X, Sim`
      );
    }

    const userDigits = onlyNumbers(userLid);
    const hasPvField = parts.length >= 7 || /liberado|permiss|fechado|aberto/i.test(parts[5] || "");
    const pvValue = hasPvField ? parsePvStatus(parts[5]) : "Com permissão 🔒";
    const collabRaw = hasPvField ? parts[6] : parts[5];

    const saved = saveCreatorProfile(userDigits, {
      jid: userLid,
      nomeArtistico: parts[0] || pushName || "Criador(a)",
      pronomes: parts[1] || "Não informado",
      cidade: parts[2] || "Não informada",
      nicho: parts[3] || "Conteúdo +18",
      plataformas: parts[4] || "Não informadas",
      pv: pvValue,
      collab: parseCollabFlag(collabRaw),
    });

    await sendSuccessReply(
      `✅ *Ficha no Club salva com sucesso!*\n\n` +
      `✨ *Nome:* ${saved.nomeArtistico}\n` +
      `🏳️‍🌈 *Pronomes:* ${saved.pronomes}\n` +
      `📍 *Cidade/UF:* ${saved.cidade}\n` +
      `🎯 *Perfil/Nicho:* ${saved.nicho}\n` +
      `🔗 *Interesses/Plataformas:* ${saved.plataformas}\n` +
      `💬 *PV:* ${saved.pv}\n` +
      `🤝 *Encontros/Collabs:* ${saved.collab ? "Aberto ✅" : "Fechado no momento ❌"}\n\n` +
      `_Qualquer membro pode ver usando *${PREFIX}perfil* ou encontrar com *${PREFIX}buscar*._`
    );
  },
};
