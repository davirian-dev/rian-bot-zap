/**
 * Comando: !perfis [criadores | pv | pendentes | casais | solteiras | solteiros]
 * Lista os perfis cadastrados (!setperfil) dos membros do grupo atual,
 * separados por categoria, mostrando PV liberado/permissão/fechado,
 * se é criador de conteúdo / meio liberal e se falta cônjuge no grupo.
 */

import { PREFIX } from "../../config.js";
import { loadCreatorProfiles } from "../../services/creatorProfiles.js";
import { onlyNumbers } from "../../utils/index.js";

let siteCache = { ts: 0, items: [] };

async function fetchSiteProfilesForList() {
  if (Date.now() - siteCache.ts < 2 * 60 * 1000 && siteCache.items.length > 0) {
    return siteCache.items;
  }
  const apiUrl = String(
    process.env.CLUB_COMUNIDADE_API_URL || "https://clubcasalzaum.vercel.app/api/comunidade/"
  ).trim();
  const memberCode = String(
    process.env.CLUB_MEMBER_CODE || process.env.MEMBER_ACCESS_CODE || "123"
  ).trim();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(apiUrl, {
      headers: { "x-membro-codigo": memberCode },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return siteCache.items;
    const data = await res.json();
    const items = Array.isArray(data?.afinidades) ? data.afinidades : [];
    siteCache = { ts: Date.now(), items };
    return items;
  } catch (_) {
    return siteCache.items;
  }
}

function getPvBadge(pv) {
  const s = String(pv || "").toLowerCase();
  if (s.includes("liberado")) return "🔓 PV";
  if (s.includes("fechado")) return "🚫 PV";
  return "🔒 PV";
}

function getPapelBadge(p) {
  const papel = String(p.papelClub || "").toLowerCase();
  if (p.isCriador && p.isLiberal) return "🔥🎬 Liberal+Criador";
  if (papel.includes("criador") && papel.includes("liberal")) return "🔥🎬 Liberal+Criador";
  if (p.isCriador || papel.includes("criador")) return "🎬 Criador";
  return "🔥 Liberal";
}

function resolveCategoria(p) {
  if (p.categoria) return p.categoria;
  const s = `${p.nicho || ""} ${p.pronomes || ""}`.toLowerCase();
  if (s.includes("trisal")) return "Trisal";
  if (s.includes("casal")) return "Casal";
  if (s.includes("solteira") || s.includes("mulher") || s.includes("ela/dela")) return "Mulher Solteira";
  if (s.includes("solteiro") || s.includes("homem") || s.includes("ele/dele")) return "Homem Solteiro";
  return "Casal";
}

function formatLine(p) {
  const badges = [getPvBadge(p.pv), getPapelBadge(p)];
  if (p.fromSite) badges.push("🌐 Site");
  let extra = "";
  if (p.situacaoCasal === "sem_esposa") extra = " _(sem esposa no grupo)_";
  else if (p.situacaoCasal === "sem_marido") extra = " _(sem marido no grupo)_";
  return `• *${p.nomeArtistico || "Membro"}*${extra} — ${badges.join(" • ")}`;
}

export default {
  name: "perfis",
  description: "Lista quem é quem no grupo (casais, cônjuge pendente, solteiras, solteiros, criadores e PV)",
  commands: ["perfis", "quem", "fichas"],
  usage: `${PREFIX}perfis [criadores | pv | pendentes | casais | solteiras | solteiros]`,

  handle: async ({ socket, remoteJid, args, sendReply }) => {
    const profilesMap = loadCreatorProfiles();
    let list = Object.values(profilesMap || {});

    // Se estiver em grupo, filtra apenas membros presentes no grupo atual
    let groupMembersCount = 0;
    if (remoteJid?.endsWith("@g.us")) {
      try {
        const meta = await socket.groupMetadata(remoteJid);
        const participantDigits = new Set();
        for (const p of meta?.participants || []) {
          for (const raw of [p.id, p.lid, p.phoneNumber, p.jid]) {
            const d = onlyNumbers(raw);
            if (d) participantDigits.add(d);
          }
        }
        groupMembersCount = (meta?.participants || []).length;
        if (participantDigits.size > 0) {
          list = list.filter((prof) => {
            const d1 = onlyNumbers(prof.id);
            const d2 = onlyNumbers(prof.jid);
            return (d1 && participantDigits.has(d1)) || (d2 && participantDigits.has(d2));
          });
        }
      } catch (_) {}
    }

    // Inclui perfis cadastrados diretamente no site (sem duplicar por nome)
    const existingNames = new Set(
      list.map((p) => String(p.nomeArtistico || "").toLowerCase().trim()).filter(Boolean)
    );
    const siteItems = await fetchSiteProfilesForList();
    for (const s of siteItems) {
      const nomeSite = String(s.perfil || "").trim();
      if (!nomeSite || existingNames.has(nomeSite.toLowerCase())) continue;
      existingNames.add(nomeSite.toLowerCase());
      list.push({
        nomeArtistico: nomeSite,
        categoria: resolveCategoria({ nicho: s.tipo, pronomes: "" }),
        nicho: s.tipo || "Casal",
        pv: s.contato ? "Liberado 🔓" : "Com permissão 🔒",
        papelClub: /criador/i.test(`${s.tipo || ""} ${s.descricao || ""}`)
          ? "Meio Liberal + Criador(a) +18"
          : "Meio Liberal",
        fromSite: true,
      });
    }

    if (list.length === 0) {
      return sendReply(
        `📋 Ainda ninguém cadastrou o perfil aqui.\n\n` +
          `Cadastre o seu em 1 linha:\n` +
          `*${PREFIX}setperfil Casal | João e Maria | PV liberado*\n` +
          `_Ou envie só *${PREFIX}setperfil* para ver todos os exemplos._`,
      );
    }

    const filtro = String(args?.[0] || "").toLowerCase().trim();

    if (filtro === "criadores" || filtro === "criador") {
      list = list.filter((p) => p.isCriador || /criador|privacy|onlyfans/i.test(`${p.papelClub || ""} ${p.nicho || ""}`));
    } else if (filtro === "pv") {
      list = list.filter((p) => /liberado/i.test(p.pv || ""));
    } else if (filtro === "pendentes" || filtro === "incompletos") {
      list = list.filter((p) => p.situacaoCasal === "sem_esposa" || p.situacaoCasal === "sem_marido");
    } else if (filtro === "casais" || filtro === "casal") {
      list = list.filter((p) => resolveCategoria(p) === "Casal");
    } else if (filtro === "solteiras" || filtro === "solteira") {
      list = list.filter((p) => resolveCategoria(p) === "Mulher Solteira");
    } else if (filtro === "solteiros" || filtro === "solteiro") {
      list = list.filter((p) => resolveCategoria(p) === "Homem Solteiro");
    }

    if (list.length === 0) {
      return sendReply(`Nenhum perfil encontrado para o filtro *${filtro}*.`);
    }

    const casaisOk = [];
    const casaisPendentes = [];
    const trisais = [];
    const solteiras = [];
    const solteiros = [];

    for (const p of list) {
      const cat = resolveCategoria(p);
      if (cat === "Casal") {
        if (p.situacaoCasal === "sem_esposa" || p.situacaoCasal === "sem_marido") {
          casaisPendentes.push(p);
        } else {
          casaisOk.push(p);
        }
      } else if (cat === "Trisal") {
        trisais.push(p);
      } else if (cat === "Mulher Solteira") {
        solteiras.push(p);
      } else {
        solteiros.push(p);
      }
    }

    const sections = [];
    if (casaisOk.length) {
      sections.push(`👫 *CASAIS NO GRUPO (${casaisOk.length}):*\n${casaisOk.map(formatLine).join("\n")}`);
    }
    if (casaisPendentes.length) {
      sections.push(`⚠️ *CASAIS COM CÔNJUGE FORA (${casaisPendentes.length}):*\n${casaisPendentes.map(formatLine).join("\n")}`);
    }
    if (trisais.length) {
      sections.push(`🔺 *TRISAIS (${trisais.length}):*\n${trisais.map(formatLine).join("\n")}`);
    }
    if (solteiras.length) {
      sections.push(`🙋‍♀️ *MULHERES SOLTEIRAS (${solteiras.length}):*\n${solteiras.map(formatLine).join("\n")}`);
    }
    if (solteiros.length) {
      sections.push(`🙋‍♂️ *HOMENS SOLTEIROS (${solteiros.length}):*\n${solteiros.map(formatLine).join("\n")}`);
    }

    const header = filtro
      ? `📋 *PERFIS DO GRUPO — FILTRO: ${filtro.toUpperCase()} (${list.length})*`
      : `📋 *QUEM É QUEM NO GRUPO (${list.length}${groupMembersCount ? `/${groupMembersCount}` : ""} cadastrados)*`;

    await sendReply(
      `${header}\n\n` +
        `${sections.join("\n\n")}\n\n` +
        `💡 _Filtros: *${PREFIX}perfis pv* | *${PREFIX}perfis criadores* | *${PREFIX}perfis pendentes*_\n` +
        `✍️ _Cadastre ou atualize o seu com *${PREFIX}setperfil*_`,
    );
  },
};
