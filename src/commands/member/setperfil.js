import { PREFIX } from "../../config.js";
import { saveCreatorProfile } from "../../services/creatorProfiles.js";
import { onlyNumbers } from "../../utils/index.js";

function parseCollabFlag(raw) {
  const v = String(raw || "").trim().toLowerCase();
  if (!v) return true;
  if (/^(n|nao|não|fechado|off|0|false)/.test(v)) return false;
  return true;
}

export default {
  name: "setperfil",
  description:
    "Cadastra sua ficha fixa de criador (nome artístico, pronomes, cidade/UF, nicho, plataformas e collabs)",
  commands: ["setperfil", "criarperfil", "meuperfil"],
  usage: `${PREFIX}setperfil Nome, Pronomes, Cidade/UF, Nicho, Plataformas, Collab (Sim/Não)

Exemplo:
${PREFIX}setperfil Casalzaum, ele/ela, Salvador/BA, Casal Liberal +18, Privacy e X, Sim`,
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
        `📝 *Como cadastrar sua ficha de criador:*\n\n` +
        `${PREFIX}setperfil Nome, Pronomes, Cidade/UF, Nicho, Plataformas, Collab (Sim/Não)\n\n` +
        `*Exemplo pronto (só copiar e trocar):*\n` +
        `${PREFIX}setperfil Luna, ela/dela, Salvador/BA, Solo e Casal, Privacy e X, Sim`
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
    const saved = saveCreatorProfile(userDigits, {
      jid: userLid,
      nomeArtistico: parts[0] || pushName || "Criador(a)",
      pronomes: parts[1] || "Não informado",
      cidade: parts[2] || "Não informada",
      nicho: parts[3] || "Conteúdo +18",
      plataformas: parts[4] || "Não informadas",
      collab: parseCollabFlag(parts[5]),
    });

    await sendSuccessReply(
      `✅ *Ficha de Criador salva com sucesso!*\n\n` +
      `✨ *Nome:* ${saved.nomeArtistico}\n` +
      `🏳️‍🌈 *Pronomes:* ${saved.pronomes}\n` +
      `📍 *Cidade/UF:* ${saved.cidade}\n` +
      `🎯 *Nicho:* ${saved.nicho}\n` +
      `🔗 *Plataformas:* ${saved.plataformas}\n` +
      `🤝 *Aberto a Collabs:* ${saved.collab ? "Sim ✅" : "Não no momento ❌"}\n\n` +
      `_Qualquer membro pode ver usando *${PREFIX}perfil* ou encontrar com *${PREFIX}buscar*._`
    );
  },
};
