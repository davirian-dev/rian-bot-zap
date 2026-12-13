import { createHash } from "node:crypto";
import fs from "node:fs";
import { OWNER_LID, PREFIX } from "../../config.js";
import { saveCreatorProfile } from "../../services/creatorProfiles.js";
import {
  parseNascimento,
  formatarNascimento,
  marcarPendenteAniversario,
} from "../../services/aniversarioService.js";
import { detectImageMimetype } from "../../services/imageOptimizer.js";
import { getProfileImageData } from "../../services/profile.js";
import { onlyNumbers } from "../../utils/index.js";

function inferTipoPerfil(nichoRaw, pronomesRaw) {
  const s = `${nichoRaw || ""} ${pronomesRaw || ""}`.toLowerCase();
  if (s.includes("trisal")) return "Trisal";
  if (s.includes("casal")) return "Casal";
  if (s.includes("lgbt") || s.includes("trans") || s.includes("nao binario") || s.includes("não binário")) return "LGBTQIA+";
  if (s.includes("solteira") || s.includes("mulher") || s.includes("ela/dela") || s.includes("criadora")) return "Mulher Solteira";
  if (s.includes("solteiro") || s.includes("homem") || s.includes("single") || s.includes("ele/dele")) return "Homem Solteiro";
  return "Casal";
}

function inferOrientacao(nichoRaw) {
  const s = String(nichoRaw || "").toLowerCase();
  if (s.includes("ambos bi")) return "Casal: Ambos Bi";
  if (s.includes("ela bi")) return "Casal: Ela Bi / Ele Hétero";
  if (s.includes("ele bi")) return "Casal: Ele Bi / Ela Hétero";
  if (s.includes("bi")) return "Bissexual";
  if (s.includes("gay")) return "Gay";
  if (s.includes("lésbica") || s.includes("lesbica")) return "Lésbica";
  if (s.includes("pan")) return "Pansexual";
  return "Hétero";
}

async function syncPerfilParaSite(userDigits, saved) {
  const token = String(process.env.CLUB_ADMIN_TOKEN || process.env.ADMIN_API_TOKEN || "").trim();
  if (!token || !userDigits) return false;
  const apiUrl = String(process.env.CLUB_COMUNIDADE_API_URL || "https://clubcasalzaum.vercel.app/api/comunidade").trim();
  const externalId = `wa-${createHash("sha256").update(String(userDigits)).digest("hex").slice(0, 16)}`;
  const pvLiberado = String(saved.pv || "").toLowerCase().includes("liberado");
  let jornalVezes = 0;
  try { jornalVezes = JSON.parse(fs.readFileSync("database/jornal-aparicoes.json", "utf-8")).counts[userDigits]?.vezes || 0; } catch (_) {}
  const payload = {
    acao: "sync_bot_perfil",
    externalId,
    perfil: saved.nomeArtistico,
    tipo: inferTipoPerfil(saved.nicho, saved.pronomes),
    orientacao: inferOrientacao(saved.nicho),
    cidade: saved.cidade,
    procura: saved.extras || saved.plataformas,
    descricao: [
      saved.situacaoCasal === "sem_esposa" ? "Casal (esposa fora do grupo)" : saved.situacaoCasal === "sem_marido" ? "Casal (marido fora do grupo)" : "",
      `Atuação: ${saved.papelClub || saved.nicho}`,
      `PV: ${saved.pv}`,
      saved.extras ? `Sobre: ${saved.extras}` : "",
      saved.verificado ? "✅ Verificado(a) pela moderação" : "",
      jornalVezes ? `🗞️ Jornal do Club: ${jornalVezes}x` : "",
    ].filter(Boolean).join(" • "),
    contato: "",
    autorizaPv: pvLiberado,
  };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch (_) {
    return false;
  }
}

function parseCollabFlag(raw) {
  const v = String(raw || "").trim().toLowerCase();
  if (!v) return true;
  if (/^(n|nao|não|fechado|off|0|false)/.test(v)) return false;
  return true;
}

function normalizeStr(v) {
  return String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parsePvStatus(raw) {
  const v = normalizeStr(raw);
  if (!v) return "Com permissão 🔒";
  if (/(liberado|aberto|livre|pode chamar|pv sim|pv on)/.test(v)) return "Liberado 🔓";
  if (/(fechado|bloqueado|proibido|pv nao|pv off|sem pv)/.test(v)) return "Fechado 🚫";
  if (/(permiss|pedir|aviso)/.test(v)) return "Com permissão 🔒";
  if (/^(sim|on)/.test(v)) return "Liberado 🔓";
  if (/^(nao|off)/.test(v)) return "Fechado 🚫";
  return "Com permissão 🔒";
}

const TIPO_SEGMENT_REGEX =
  /^(casal(\s+hm|\s+mm|\s+hh|\s+liberal|\s+sem\s+(a\s+)?esposa|\s+sem\s+(o\s+)?marido|\s+sem\s+(o\s+)?esposo)?|trisal|solteira|solteiro|mulher\s+solteira|homem\s+solteiro|so\s+(o\s+)?marido|so\s+(a\s+)?esposa)$/;

const PRONOME_REGEX = /^(ele\/ela|ela\/ele|ela\/dela|ele\/dele|elu\/delu|todos)$/;
const CIDADE_UF_REGEX = /^[a-z\s]{3,30}\/[a-z]{2}$/;
const PURE_PAPEL_REGEX =
  /^(criador|criadora|criador de conteudo|criadora de conteudo|criador \+18|criadora \+18|vende conteudo|meio liberal|liberal|liberal e criador|criador e liberal|liberal e criadora|criadora e liberal|criadora de conteudo e liberal|criador de conteudo e liberal|liberal e criador de conteudo|liberal e criadora de conteudo|ambos)$/;

function detectFreeOrderProfile(parts, rawFull, webMessage) {
  const fullNorm = normalizeStr(rawFull);

  // Encontra qual segmento indica o Tipo (em qualquer posição)
  let categoria = "";
  let situacaoCasal = "individual";
  let tipoIndex = -1;

  for (let i = 0; i < parts.length; i++) {
    const segNorm = normalizeStr(parts[i]);
    if (
      TIPO_SEGMENT_REGEX.test(segNorm) ||
      /\b(casal sem esposa|casal sem marido|casal sem esposo|esposa fora|marido fora|so marido|so esposa)\b/.test(segNorm)
    ) {
      tipoIndex = i;
      if (/trisal/.test(segNorm)) {
        categoria = "Trisal";
        situacaoCasal = "ambos_no_grupo";
      } else if (/casal|esposa|marido/.test(segNorm)) {
        categoria = "Casal";
        if (/sem (a )?esposa|esposa fora|so (o )?marido/.test(segNorm)) {
          situacaoCasal = "sem_esposa";
        } else if (/sem (o )?(marido|esposo)|(marido|esposo) fora|so (a )?esposa/.test(segNorm)) {
          situacaoCasal = "sem_marido";
        } else {
          situacaoCasal = "ambos_no_grupo";
        }
      } else if (/solteira|mulher/.test(segNorm)) {
        categoria = "Mulher Solteira";
      } else if (/solteiro|homem/.test(segNorm)) {
        categoria = "Homem Solteiro";
      }
      break;
    }
  }

  // Fallback: tenta inferir tipo do texto completo se o usuário escreveu junto (ex: "Casal HM liberal")
  if (!categoria) {
    if (/\btrisal\b/.test(fullNorm)) {
      categoria = "Trisal";
      situacaoCasal = "ambos_no_grupo";
    } else if (/\bcasal\b/.test(fullNorm)) {
      categoria = "Casal";
      if (/sem (a )?esposa|esposa fora|so (o )?marido/.test(fullNorm)) {
        situacaoCasal = "sem_esposa";
      } else if (/sem (o )?(marido|esposo)|(marido|esposo) fora|so (a )?esposa/.test(fullNorm)) {
        situacaoCasal = "sem_marido";
      } else {
        situacaoCasal = "ambos_no_grupo";
      }
    } else if (/\bsolteira\b|\bcriadora\b/.test(fullNorm)) {
      categoria = "Mulher Solteira";
    } else if (/\bsolteiro\b|\bcriador\b/.test(fullNorm)) {
      categoria = "Homem Solteiro";
    } else {
      return null;
    }
  }

  const isCriador = /(criador|criadora|vende|vendendo|conteudo|privacy|onlyfans|pack|vip)/.test(fullNorm);
  const isLiberal = /(liberal|swing|menage|encontro|festa|casal|trisal|solteir)/.test(fullNorm);

  let papelClub = "Meio Liberal";
  if (isCriador && isLiberal) {
    papelClub = "Meio Liberal + Criador(a) +18";
  } else if (isCriador) {
    papelClub = "Criador(a) de Conteúdo +18";
  }

  const mentioned = webMessage?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  const conjugeJid = mentioned[0] || "";

  let nome = "";
  let pronomes = "";
  let cidade = "";
  let pvRaw = "";
  let nascimento = null;
  const extrasList = [];

  for (let i = 0; i < parts.length; i++) {
    if (i === tipoIndex) continue;
    const seg = parts[i];
    const segNorm = normalizeStr(seg);
    if (!segNorm) continue;
    if (seg.includes("@") && onlyNumbers(seg).length >= 8) continue;

    if (PRONOME_REGEX.test(segNorm)) {
      pronomes = seg;
      continue;
    }
    if (!cidade && CIDADE_UF_REGEX.test(segNorm)) {
      cidade = seg;
      continue;
    }
    if (/(^pv\b|\bpv\s+(liberado|fechado|permiss|aberto|sim|nao)|^(liberado|fechado|permissao|com permissao)$)/.test(segNorm)) {
      pvRaw = seg;
      continue;
    }
    if (PURE_PAPEL_REGEX.test(segNorm)) {
      continue;
    }
    if (!nascimento) {
      const nasc = parseNascimento(seg);
      // So aceita se o segmento for basicamente a data (evita pegar idade/numero solto)
      if (nasc && seg.replace(/[\d\s\/.-]/g, "").length <= 12) {
        nascimento = nasc;
        continue;
      }
    }
    if (!nome) {
      nome = seg;
    } else {
      extrasList.push(seg);
    }
  }

  const pvValue = pvRaw
    ? parsePvStatus(pvRaw)
    : parsePvStatus(
        fullNorm.includes("pv liberado")
          ? "liberado"
          : fullNorm.includes("pv fechado")
            ? "fechado"
            : "permissao",
      );

  const defaultPronomes =
    categoria === "Casal"
      ? "ele/ela"
      : categoria === "Mulher Solteira"
        ? "ela/dela"
        : categoria === "Homem Solteiro"
          ? "ele/dele"
          : "Não informado";

  return {
    categoria,
    situacaoCasal,
    conjugeJid,
    papelClub,
    isCriador,
    isLiberal,
    nome,
    pronomes: pronomes || defaultPronomes,
    cidade: cidade || "Salvador/BA",
    extras: extrasList.join(" • "),
    pv: pvValue,
    nascimento,
  };
}

function formatSituacaoCasal(situacao) {
  if (situacao === "ambos_no_grupo") return "Os dois no grupo ✅";
  if (situacao === "sem_esposa") return "⚠️ Só o marido no grupo (esposa fora)";
  if (situacao === "sem_marido") return "⚠️ Só a esposa no grupo (marido fora)";
  return "";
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
    socket,
    remoteJid,
    fullArgs,
    userLid,
    pushName,
    webMessage,
    sendErrorReply,
    sendSuccessReply,
  }) => {
    const raw = (fullArgs || "").trim();
    if (!raw) {
      return await sendErrorReply(
        `📝 *Como cadastrar seu perfil no Club (em qualquer ordem!):*\n\n` +
        `Basta colocar seu *Nome* e o seu *Tipo* (Casal, Casal sem esposa, Casal sem marido, Trisal, Solteira ou Solteiro) separados por vírgula. O resto é opcional!\n\n` +
        `⚡ *Exemplo curto (mínimo):*\n` +
        `${PREFIX}setperfil João e Maria, Casal\n\n` +
        `✨ *Exemplo completo (com extras):*\n` +
        `${PREFIX}setperfil Luna, Solteira, 25 anos, Salvador/BA, Criadora de conteúdo e liberal, Privacy e encontros, PV liberado\n\n` +
        `💡 _Se for casal com cônjuge fora do grupo, use *Casal sem esposa* ou *Casal sem marido*._\n` +
        `📋 _Veja quem é quem no grupo com *${PREFIX}perfis*!_`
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

    const userDigits = onlyNumbers(userLid);
    const quick = detectFreeOrderProfile(parts, raw, webMessage);

    let saved;
    if (quick) {
      const nomeFinal = quick.nome || pushName || `Membro (${userDigits.slice(-4)})`;
      saved = saveCreatorProfile(userDigits, {
        jid: userLid,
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
        ...(quick.nascimento ? { nascimento: quick.nascimento } : {}),
      });
      if (!saved.nascimento) marcarPendenteAniversario(userDigits);

      const synced = await syncPerfilParaSite(userDigits, saved);
      const situacaoLinha = formatSituacaoCasal(quick.situacaoCasal);
      const syncNote = synced
        ? `\n🌐 *Portal:* ficha sincronizada para aprovação da moderação.`
        : `\n🌐 *Portal:* https://clubcasalzaum.vercel.app/comunidade/#afinidades`;

      const cardText =
        `✅ *Perfil salvo no Club!*\n\n` +
        `👤 *Nome:* ${saved.nomeArtistico}\n` +
        `🏷️ *Tipo:* ${saved.categoria}\n` +
        (situacaoLinha ? `💑 *Casal no grupo:* ${situacaoLinha}\n` : "") +
        `🎭 *Atuação:* ${saved.papelClub}\n` +
        `💬 *PV:* ${saved.pv}\n` +
        (saved.extras ? `✨ *Sobre / Extras:* ${saved.extras}\n` : "") +
        (saved.nascimento
          ? `🎂 *Aniversário:* ${formatarNascimento(saved.nascimento)}\n`
          : `🎂 _Quer aparecer nos aniversariantes do Club? Manda *${PREFIX}aniversario 15/03/1990* (ano opcional)._\n`) +
        `${syncNote}\n\n` +
        `_Veja os perfis do grupo com *${PREFIX}perfis* ou *${PREFIX}perfil*._`;

      let sentWithPhoto = false;
      try {
        const { buffer: imageBuffer } = await getProfileImageData(socket, userLid);
        if (imageBuffer && imageBuffer.length > 0) {
          const mimetype = await detectImageMimetype(imageBuffer, "image/jpeg");
          await socket.sendMessage(
            remoteJid,
            {
              image: imageBuffer,
              mimetype,
              caption: cardText,
              mentions: [userLid],
            },
            webMessage ? { quoted: webMessage } : undefined,
          );
          sentWithPhoto = true;
        }
      } catch (_) {}

      if (!sentWithPhoto) {
        await sendSuccessReply(cardText);
      }

      // Avisa o dono no PV se for casal com cônjuge fora do grupo
      if (OWNER_LID && (quick.situacaoCasal === "sem_esposa" || quick.situacaoCasal === "sem_marido")) {
        try {
          let grupoNome = remoteJid?.endsWith("@g.us") ? remoteJid : "PV";
          if (remoteJid?.endsWith("@g.us")) {
            const meta = await socket.groupMetadata(remoteJid).catch(() => null);
            if (meta?.subject) grupoNome = meta.subject;
          }
          await socket.sendMessage(OWNER_LID, {
            text:
              `⚠️ *Casal com cônjuge fora do grupo (!setperfil)*\n` +
              `👤 *Nome:* ${saved.nomeArtistico}\n` +
              `📱 *ID/Contato:* ${userDigits}\n` +
              `💑 *Situação:* ${situacaoLinha}\n` +
              `👥 *Origem:* ${grupoNome}`,
          });
        } catch (_) {}
      }
      return;
    }

    if (parts.length < 3) {
      return await sendErrorReply(
        `Use o formato rápido:\n*${PREFIX}setperfil Casal | Seu Nome | PV liberado*\n\nou informe *Nome, Pronomes e Cidade/UF* separados por vírgula.`
      );
    }

    const hasPvField = parts.length >= 7 || /liberado|permiss|fechado|aberto/i.test(parts[5] || "");
    const pvValue = hasPvField ? parsePvStatus(parts[5]) : "Com permissão 🔒";
    const collabRaw = hasPvField ? parts[6] : parts[5];
    const nichoText = parts[3] || "Conteúdo +18";
    const fullNorm = normalizeStr(`${nichoText} ${parts[4] || ""}`);
    const isCriador = /(criador|criadora|vende|conteudo|privacy|onlyfans|pack)/.test(fullNorm);
    const isLiberal = /(liberal|casal|trisal|solteir|swing|festa|encontro)/.test(fullNorm);
    const papelClub = isCriador && isLiberal
      ? "Meio Liberal + Criador(a) +18"
      : isCriador
        ? "Criador(a) de Conteúdo +18"
        : "Meio Liberal";

    saved = saveCreatorProfile(userDigits, {
      jid: userLid,
      nomeArtistico: parts[0] || pushName || "Criador(a)",
      pronomes: parts[1] || "Não informado",
      cidade: parts[2] || "Não informada",
      nicho: nichoText,
      categoria: inferTipoPerfil(nichoText, parts[1]),
      situacaoCasal: /casal/i.test(nichoText) ? "ambos_no_grupo" : "individual",
      papelClub,
      isCriador,
      isLiberal,
      plataformas: parts[4] || "Não informadas",
      pv: pvValue,
      collab: parseCollabFlag(collabRaw),
    });

    const synced = await syncPerfilParaSite(userDigits, saved);
    const syncNote = synced
      ? `\n🌐 *Portal da Comunidade:* ficha enviada para aprovação da moderação (sem expor seu número). Para editar depois, basta mandar *${PREFIX}setperfil* novamente.`
      : `\n🌐 *Portal da Comunidade:* https://clubcasalzaum.vercel.app/comunidade/#afinidades`;

    await sendSuccessReply(
      `✅ *Ficha no Club salva com sucesso!*\n\n` +
      `✨ *Nome:* ${saved.nomeArtistico}\n` +
      `🏳️‍🌈 *Pronomes:* ${saved.pronomes}\n` +
      `📍 *Cidade/UF:* ${saved.cidade}\n` +
      `🎯 *Perfil/Nicho:* ${saved.nicho}\n` +
      `🎭 *Atuação:* ${saved.papelClub}\n` +
      `🔗 *Interesses/Plataformas:* ${saved.plataformas}\n` +
      `💬 *PV:* ${saved.pv}\n` +
      `🤝 *Encontros/Collabs:* ${saved.collab ? "Aberto ✅" : "Fechado no momento ❌"}\n` +
      `${syncNote}\n\n` +
      `_Qualquer membro pode ver usando *${PREFIX}perfis* ou *${PREFIX}perfil*._`
    );
  },
};

export { detectFreeOrderProfile, formatSituacaoCasal, syncPerfilParaSite };
