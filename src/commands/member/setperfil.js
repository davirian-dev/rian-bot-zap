import { createHash } from "node:crypto";
import { OWNER_LID, PREFIX } from "../../config.js";
import { saveCreatorProfile } from "../../services/creatorProfiles.js";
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

function detectQuickProfile(parts, rawFull, webMessage) {
  const firstNorm = normalizeStr(parts[0] || "");
  const isQuick =
    /^(casal|trisal|solteira|solteiro|mulher solteira|homem solteiro|esposa|marido|criador|criadora)/.test(
      firstNorm,
    );
  if (!isQuick) return null;

  const fullNorm = normalizeStr(rawFull);
  let categoria = "Casal";
  let situacaoCasal = "individual";

  if (/trisal/.test(firstNorm)) {
    categoria = "Trisal";
    situacaoCasal = "ambos_no_grupo";
  } else if (/casal|esposa|marido/.test(firstNorm)) {
    categoria = "Casal";
    if (/sem esposa|esposa fora|so marido|so o marido|sem a esposa/.test(fullNorm)) {
      situacaoCasal = "sem_esposa";
    } else if (/sem marido|sem esposo|marido fora|esposo fora|so esposa|so a esposa|sem o marido|sem o esposo/.test(fullNorm)) {
      situacaoCasal = "sem_marido";
    } else {
      situacaoCasal = "ambos_no_grupo";
    }
  } else if (/solteira|mulher|criadora/.test(firstNorm)) {
    categoria = "Mulher Solteira";
  } else if (/solteiro|homem|criador/.test(firstNorm)) {
    categoria = "Homem Solteiro";
  }

  const isCriador = /(criador|criadora|vende|vendendo|conteudo|privacy|onlyfans|pack|vip)/.test(fullNorm);
  const isLiberal = /(liberal|swing|menage|encontro|festa|casal|trisal|solteir)/.test(fullNorm);

  let papelClub = "Meio Liberal";
  if (isCriador && isLiberal) {
    papelClub = "Meio Liberal + Criador(a) +18";
  } else if (isCriador) {
    papelClub = "Criador(a) de Conteúdo +18";
  }

  // Extrai menção de cônjuge se houver
  const mentioned = webMessage?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  const conjugeJid = mentioned[0] || "";

  // Encontra o nome e coleta quaisquer extras livres (cidade, fetiches, plataformas, bio curta)
  const resto = parts.slice(1);
  let nome = "";
  let pvRaw = "";
  const extrasList = [];
  for (const seg of resto) {
    const segNorm = normalizeStr(seg);
    if (!segNorm) continue;
    if (seg.includes("@") && onlyNumbers(seg).length >= 8) continue;
    if (/(^pv\b|liberado|fechado|permiss)/.test(segNorm)) {
      pvRaw = seg;
      continue;
    }
    if (
      /^(criador|criadora|vende conteudo|meio liberal|liberal|liberal e criador|criador e liberal|liberal e criadora|criadora e liberal|ambos)$/.test(
        segNorm,
      )
    ) {
      continue;
    }
    if (!nome) {
      nome = seg;
    } else {
      extrasList.push(seg);
    }
  }

  const pvValue = pvRaw ? parsePvStatus(pvRaw) : parsePvStatus(
    fullNorm.includes("pv liberado")
      ? "liberado"
      : fullNorm.includes("pv fechado")
        ? "fechado"
        : "permissao",
  );

  return {
    categoria,
    situacaoCasal,
    conjugeJid,
    papelClub,
    isCriador,
    isLiberal,
    nome,
    extras: extrasList.join(" • "),
    pv: pvValue,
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
        `📝 *Como cadastrar seu perfil rápido no Club:*\n\n` +
        `Envie separado por vírgula:\n` +
        `*${PREFIX}setperfil Tipo, Nome, Extras (idade, cidade, criador, PV, @cônjuge)*\n\n` +
        `*Exemplos:*\n` +
        `• ${PREFIX}setperfil Casal, João e Maria, 28 e 26 anos, Ela bi, PV liberado\n` +
        `• ${PREFIX}setperfil Casal sem esposa, Carlos, 32 anos, PV permissão\n` +
        `• ${PREFIX}setperfil Casal sem marido, Ana, 29 anos, PV fechado\n` +
        `• ${PREFIX}setperfil Solteira, Luna, 25 anos, Criadora de conteúdo e liberal, Privacy, PV liberado\n` +
        `• ${PREFIX}setperfil Solteiro, Pedro, 30 anos, Criador de conteúdo, PV permissão\n` +
        `• ${PREFIX}setperfil Trisal, Lucas Bia e Ju, 27 anos, PV liberado\n\n` +
        `_Nos extras você pode colocar o que quiser (idade, cidade, interesses, plataformas)._\n` +
        `_Veja os perfis do grupo com *${PREFIX}perfis*!_`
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
    const quick = detectQuickProfile(parts, raw, webMessage);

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
        pronomes: quick.categoria === "Casal" ? "ele/ela" : quick.categoria === "Mulher Solteira" ? "ela/dela" : quick.categoria === "Homem Solteiro" ? "ele/dele" : "Não informado",
        cidade: "Salvador/BA",
        extras: quick.extras || "",
        plataformas: quick.extras || quick.papelClub,
        pv: quick.pv,
        collab: quick.isCriador || quick.pv === "Liberado 🔓",
      });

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
        `${syncNote}\n\n` +
        `_Veja os perfis do grupo com *${PREFIX}perfis* ou *${PREFIX}perfil*._`;

      let sentWithPhoto = false;
      try {
        const { buffer: imageBuffer } = await getProfileImageData(socket, userLid);
        if (imageBuffer && imageBuffer.length > 0) {
          await socket.sendMessage(
            remoteJid,
            {
              image: imageBuffer,
              mimetype: detectImageMimetype(imageBuffer),
              caption: cardText,
              mentions: [userLid],
            },
            { quoted: webMessage },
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
