import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIX } from "../../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
import { InvalidParameterError } from "../../errors/index.js";
import { getProfileImageData } from "../../services/profile.js";
import {
  getCreatorProfile,
  loadCreatorProfiles,
  searchCreatorProfiles,
} from "../../services/creatorProfiles.js";
import {
  lerAtividadeMembros,
  resumoAtividade,
} from "../../services/groupActivityTracker.js";
import { isGroup, onlyNumbers } from "../../utils/index.js";
import { detectImageMimetype } from "../../services/imageOptimizer.js";
import { getUserQuizStats } from "../../services/quizRanking.js";
import { getAparicoesJornal } from "../../services/jornalAparicoes.js";
import {
  buscarJogadorFutGamerPorNick,
  ehGrupoFutGamer,
  formatarPerfilJogadorFutGamer,
} from "../../services/futgamer.js";
import { COMUNIDADES, obterContextoPv } from "../../services/pvRouter.js";

let siteAfinidadesCache = { ts: 0, items: [] };
const SITE_CACHE_TTL_MS = 2 * 60 * 1000;

async function fetchSiteAfinidades() {
  if (Date.now() - siteAfinidadesCache.ts < SITE_CACHE_TTL_MS && siteAfinidadesCache.items.length > 0) {
    return siteAfinidadesCache.items;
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
    if (!res.ok) return siteAfinidadesCache.items;
    const data = await res.json();
    const items = Array.isArray(data?.afinidades) ? data.afinidades : [];
    siteAfinidadesCache = { ts: Date.now(), items };
    return items;
  } catch (_) {
    return siteAfinidadesCache.items;
  }
}

function normSearch(v) {
  return String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

async function searchSiteProfiles(query) {
  const term = normSearch(query);
  if (!term) return [];
  const items = await fetchSiteAfinidades();
  return items.filter((a) => {
    const hay = normSearch(
      [a.perfil, a.tipo, a.orientacao, a.cidade, a.procura, a.descricao].join(" ")
    );
    return hay.includes(term);
  });
}

function getPatente(totalMensagens) {
  if (totalMensagens >= 2000) return "👑 Lenda do Club";
  if (totalMensagens >= 1000) return "🔥 VIP Ouro";
  if (totalMensagens >= 500) return "💎 Veterano(a)";
  if (totalMensagens >= 200) return "⚡ Super Ativo(a)";
  if (totalMensagens >= 50) return "✨ Participativo(a)";
  return "👀 Novato(a) / Observador(a)";
}

export default {
  name: "perfil",
  description:
    "Mostra a ficha de criador e estatísticas de atividade do usuário no grupo",
  commands: ["perfil", "profile"],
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
    webMessage,
  }) => {
    // Em sala FutGamer (ou PV com contexto FutGamer salvo pelo roteador),
    // !perfil é o perfil do jogador; no Club, comportamento de sempre.
    const pvFutGamer =
      !isGroup(remoteJid) &&
      !webMessage?.key?.fromMe &&
      obterContextoPv([remoteJid, webMessage?.key?.remoteJidAlt].filter(Boolean)) ===
        COMUNIDADES.FUTGAMER;
    if (ehGrupoFutGamer(remoteJid) || pvFutGamer) {
      const textoBusca = (fullArgs || args.join(" ")).trim();
      let alvo = incomingMentions?.[0] || (isReply && replyJid ? replyJid : userLid);
      if (!incomingMentions?.[0] && !isReply && textoBusca && !/^(completo|full)$/i.test(textoBusca)) {
        const encontrado = buscarJogadorFutGamerPorNick(textoBusca);
        if (encontrado) alvo = encontrado.hash;
      }
      await sendText(formatarPerfilJogadorFutGamer(alvo));
      return;
    }
    // No PV: moderação (fromMe) vê a ficha da pessoa da conversa;
    // o membro vê a própria ficha.
    let targetLid =
      !isGroup(remoteJid) && webMessage?.key?.fromMe ? remoteJid : userLid;
    if (incomingMentions?.[0]) {
      targetLid = incomingMentions[0];
    } else if (isReply && replyJid) {
      targetLid = replyJid;
    } else if (args[0] && !/^(completo|full)$/i.test(args[0])) {
      const argDigits = onlyNumbers(args[0]);
      if (argDigits.length >= 8) {
        targetLid = `${argDigits}@lid`;
      } else {
        const query = (fullArgs || args.join(" ")).trim();
        const matches = searchCreatorProfiles(query);
        if (matches.length === 0) {
          const siteMatches = await searchSiteProfiles(query);
          if (siteMatches.length === 0) {
            return await sendErrorReply(
              `Nenhum perfil encontrado para *"${query}"* (nem no bot nem no site).\nUse *${PREFIX}perfil @usuario* (marcando) ou *${PREFIX}perfis*.`
            );
          }
          await sendSuccessReact();
          if (siteMatches.length === 1) {
            const s = siteMatches[0];
            const cardSite =
              `🌐 *PERFIL NO SITE — CLUB CASALZAUM*\n\n` +
              `👤 *Perfil:* ${s.perfil}\n` +
              `🏷️ *Tipo:* ${s.tipo || "Membro"} (${s.orientacao || "Hétero"})\n` +
              `📍 *Cidade:* ${s.cidade || "Salvador - BA"}\n` +
              (s.climaHoje ? `✨ *Clima hoje:* ${s.climaHoje}\n` : "") +
              (s.procura ? `🔎 *Procura:* ${s.procura}\n` : "") +
              (s.descricao ? `📝 *Sobre:* ${s.descricao}\n` : "") +
              (s.contato ? `💬 *Contato:* ${s.contato}\n` : "") +
              `\n🔗 *Diretório oficial:* https://clubcasalzaum.vercel.app/comunidade/#afinidades`;

            if (s.foto && /^https:\/\//i.test(s.foto)) {
              try {
                await socket.sendMessage(remoteJid, {
                  image: { url: s.foto },
                  caption: cardSite,
                });
                return;
              } catch (_) {}
            }
            return await sendText(cardSite);
          }
          const shownSite = siteMatches.slice(0, 10);
          const linesSite = shownSite.map(
            (s, idx) =>
              `${idx + 1}. *${s.perfil}* — ${s.tipo || "Membro"} | 📍 ${s.cidade || "Salvador - BA"}`
          );
          return await sendText(
            `🌐 *PERFIS NO SITE PARA "${query.toUpperCase()}" (${siteMatches.length})*\n\n${linesSite.join("\n")}\n\n_Use *${PREFIX}perfil <nome exato>* para ver a ficha completa._`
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
      // Resolve LID <-> telefone: a ficha pode estar chaveada por um ou outro
      const candidatos = new Set([targetDigits]);
      let dataEntrada = null;
      try {
        if (targetLid.endsWith("@lid")) {
          const pn =
            await socket.signalRepository?.lidMapping?.getPNForLID(targetLid);
          if (pn) candidatos.add(onlyNumbers(String(pn)));
        }
      } catch (_) {}
      try {
        const contatos = JSON.parse(
          fs.readFileSync(
            path.resolve(__dirname, "../../../database/contatos-grupos.json"),
            "utf-8"
          )
        );
        for (const c of contatos) {
          const fone = onlyNumbers(c?.fone || "");
          const jidD = onlyNumbers(c?.jid || "");
          if (candidatos.has(fone) || candidatos.has(jidD)) {
            if (fone) candidatos.add(fone);
            if (jidD) candidatos.add(jidD);
            const m = String(c?.dataRegistro || "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
            if (m) {
              const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
              if (!dataEntrada || d < dataEntrada) dataEntrada = d;
            }
          }
        }
      } catch (_) {}
      const fichaFoto =
        Object.entries(loadCreatorProfiles()).find(
          ([k, p]) =>
            candidatos.has(k) ||
            (p && candidatos.has(onlyNumbers(p.jid || ""))) ||
            (p && (p.telefonesAlt || []).some((t) => candidatos.has(onlyNumbers(t))))
        )?.[1] || null;
      let imageBuffer = null;
      if (fichaFoto?.fotoCustom) {
        try {
          imageBuffer = fs.readFileSync(
            path.resolve(__dirname, "../../../", fichaFoto.fotoCustom)
          );
        } catch (_) {}
      }
      if (!imageBuffer) {
        ({ buffer: imageBuffer } = await getProfileImageData(socket, targetLid));
      }

      let participant = null;
      if (isGroup(remoteJid)) {
        const groupMetadata = await socket.groupMetadata(remoteJid);
        participant = groupMetadata.participants.find(
          (p) => p.id === targetLid || onlyNumbers(p.id) === targetDigits
        );
      }

      if (participant?.admin) {
        userRole = "Administrador";
      }

      const atividade = lerAtividadeMembros();
      const reg =
        [...candidatos].map((d) => atividade[d]).find(Boolean) || null;
      const { hoje, semana, total, ativo, nivel, sequencia, ultimaMensagem } = resumoAtividade(reg);
      const status =
        nivel === "meio-termo" ? "🟡 Meio-termo" : ativo ? "🟢 Ativo" : "👀 Observador";
      const patente = getPatente(total);

      const ficha = fichaFoto;
      let verificado = !!ficha?.verificado;
      try {
        const verifs = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../database/verificacoes.json"), "utf-8") || "{}");
        const ids = new Set([...candidatos, ...(ficha?.telefonesAlt || []).map((t) => onlyNumbers(t))]);
        verificado = verificado || [...ids].some((d) => verifs[d]?.status === "verificado");
      } catch (_) {}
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
          `• Nome: *${ficha.nomeArtistico}*${verificado ? " ✅ Verificado(a)" : ""}\n` +
          `• Pronomes: *${ficha.pronomes || "Não informado"}*\n` +
          `• Cidade/UF: *${ficha.cidade || "Não informada"}*\n` +
          (ficha.categoria ? `• Tipo: *${ficha.categoria}*\n` : "") +
          (situacaoCasalLabel ? `• Casal no grupo: *${situacaoCasalLabel}*\n` : "") +
          (ficha.conjugeJid
            ? `• Casal: @${targetLid.split("@")[0]} & @${String(targetLid === ficha.conjugeJid && ficha.titularJid ? ficha.titularJid : ficha.conjugeJid).split("@")[0]}\n`
            : "") +
          `• Perfil/Nicho: *${ficha.papelClub || ficha.nicho || "Meio Liberal"}*\n` +
          `• Interesses/Plataformas: *${ficha.extras || ficha.plataformas || "Não informado"}*\n` +
          `• PV: *${ficha.pv || "Com permissão 🔒"}*\n` +
          (ficha.nascimento?.dia
            ? `• Aniversário: *${String(ficha.nascimento.dia).padStart(2, "0")}/${String(ficha.nascimento.mes).padStart(2, "0")}* 🎂\n`
            : "") +
          `• Encontros/Collabs: *${ficha.collab ? "Aberto ✅" : "Fechado ❌"}*\n`
        : `\n_Sem ficha cadastrada. Use *${PREFIX}setperfil* para criar a sua!_\n`;

      // Rankings de mensagens (hoje, semana e total) entre todos os membros
      const resumos = Object.entries(atividade).map(([digits, r]) => ({
        digits,
        ...resumoAtividade(r),
      }));
      const posicaoEm = (campo, valor) => {
        if (!valor) return null;
        const ordenados = resumos
          .filter((x) => x[campo] > 0)
          .sort((a, b) => b[campo] - a[campo]);
        const idx = ordenados.findIndex((x) => candidatos.has(x.digits));
        return idx === -1 ? null : idx + 1;
      };
      const posicaoHoje = posicaoEm("hoje", hoje);
      const posicaoSemana = posicaoEm("semana", semana);
      const posicaoTotal = posicaoEm("total", total);

      // Próxima patente
      const patentes = [
        [2000, "👑 Lenda do Club"],
        [1000, "🔥 VIP Ouro"],
        [500, "💎 Veterano(a)"],
        [200, "⚡ Super Ativo(a)"],
        [50, "✨ Participativo(a)"],
      ];
      const proxima = [...patentes].reverse().find(([min]) => total < min);
      const linhaPatente = proxima
        ? `\n⬆️ *Próxima patente:* faltam *${proxima[0] - total}* msg(s) para ${proxima[1]}`
        : "";

      // Jogos: quiz da semana + bônus de engajamento
      const quiz = getUserQuizStats([...candidatos]);
      const bonus = semana > 0 ? reg?.bonusSemana || 0 : 0;
      const linhaJogos =
        quiz.points > 0 || bonus > 0
          ? `\n🎮 *Jogos:* ` +
            [
              quiz.points > 0
                ? `Quiz *${quiz.points}* ponto(s)${quiz.bestPosition ? ` (#${quiz.bestPosition} no ranking)` : ""}`
                : "",
              bonus > 0 ? `Bônus de engajamento *${bonus}*` : "",
            ]
              .filter(Boolean)
              .join(" • ")
          : "";

      // Jornal do Club (digest diário + canal oficial)
      let linhaJornal = "";
      try {
        const digest = JSON.parse(
          fs.readFileSync(
            path.resolve(__dirname, "../../../database/daily-digest-state.json"),
            "utf-8"
          )
        );
        const hojeBR = new Intl.DateTimeFormat("en-CA", {
          timeZone: "America/Sao_Paulo",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());
        const edicao =
          digest?.lastSentDate === hojeBR
            ? "edição de hoje já saiu"
            : digest?.lastSentDate
              ? `última edição em ${digest.lastSentDate.split("-").reverse().join("/")}`
              : "";
        const aparicoes = getAparicoesJornal([...candidatos]);
        const selo =
          aparicoes.vezes >= 5
            ? " 🌟 *Estrela do Jornal!*"
            : aparicoes.vezes >= 3
              ? " ⭐ *Famoso(a) do Club!*"
              : "";
        linhaJornal =
          (aparicoes.vezes > 0
            ? `\n🗞️ *No Jornal do Club:* apareceu *${aparicoes.vezes}* vez(es)${selo}`
            : "") +
          `\n\n🗞️ *Jornal do Club:* ${edicao ? edicao + " — " : ""}` +
          `acompanhe no site 👉 https://clubcasalzaum.vercel.app/comunidade/`;
      } catch (_) {}

      let linhaTempo = "";
      if (sequencia >= 2) linhaTempo += `\n🔥 *Sequência:* ${sequencia} dias seguidos falando`;
      if (ultimaMensagem) {
        const diasVisto = Math.floor((Date.now() - new Date(ultimaMensagem).getTime()) / 86400000);
        linhaTempo += `\n👁️ *Visto por último:* ${diasVisto === 0 ? "hoje" : diasVisto === 1 ? "ontem" : `há ${diasVisto} dias`}`;
      }
      if (dataEntrada) {
        const dias = Math.max(0, Math.floor((Date.now() - dataEntrada.getTime()) / 86400000));
        const selo = dias >= 90 ? "🌳 Veterano(a) de casa" : dias >= 30 ? "🌿 Da casa" : dias <= 7 ? "🌱 Novato(a)" : "";
        const tempo = dias >= 30 ? `${Math.floor(dias / 30)} mês(es)` : dias >= 7 ? `${Math.floor(dias / 7)} semana(s)` : `${dias} dia(s)`;
        linhaTempo += `\n📅 *No Club há:* ${tempo}${selo ? ` — ${selo}` : ""}`;
      }

      let linhaXP = "";
      try {
        const fsXP = await import("node:fs");
        const lev = JSON.parse(fsXP.readFileSync("database/leveling.json", "utf-8"));
        let eco = {};
        try { eco = JSON.parse(fsXP.readFileSync("database/economia-club.json", "utf-8")); } catch {}
        const uidXP = targetLid.split("@")[0].replace(/\D/g, "");
        const xp = lev.users?.[uidXP]?.xp || 0;
        let nXP = 1, accXP = 0;
        const reqXP = (x) => Math.round(100 * Math.pow(1.5, x - 1));
        while (xp >= accXP + reqXP(nXP)) { accXP += reqXP(nXP); nXP++; }
        const moedas = eco[uidXP]?.moedas || 0;
        linhaXP = "\n⭐ *Nível XP:* " + nXP + " (" + xp + " XP, faltam " + (accXP + reqXP(nXP) - xp) + " pro " + (nXP + 1) + ")\n🪙 *Moedas:* " + moedas;
      } catch {}
      const perfilCompleto = /completo|full/i.test(fullArgs || "");
      let mensagem =
        `👤 *PERFIL & ATIVIDADE*\n\n🏷️ *Membro:* @${targetLid.split("@")[0]}\n🎖️ *Cargo:* ${userRole}\n🏆 *Patente:* ${patente}\n📡 *Nível:* ${status}${linhaTempo}\n${blocoFicha}\n📊 *Estatísticas no Grupo:*\n• Hoje: *${hoje}* msg(s)${posicaoHoje ? ` — *#${posicaoHoje}* no ranking de hoje` : ""}\n• Semana: *${semana}* msg(s)${posicaoSemana ? ` — *#${posicaoSemana}* no ranking da semana` : ""}\n• Total registrado: *${total}* msg(s)${posicaoTotal ? ` — *#${posicaoTotal}* no ranking geral` : ""}` +
        linhaPatente + linhaXP +
        linhaJogos +
        linhaJornal;
      if (!perfilCompleto) {
        mensagem = mensagem.split("\n").filter((l) =>
          !l.includes("Hoje:") && !l.includes("Semana:") &&
          !l.includes("Visto por último") && !l.includes("Próxima patente")
        ).join("\n") + "\n\n_Perfil completo: !perfil completo_";
      }

      await sendSuccessReact();

      const mimetype = await detectImageMimetype(imageBuffer, "image/jpeg");

      await socket.sendMessage(remoteJid, {
        image: imageBuffer,
        mimetype,
        caption: mensagem,
        mentions: ficha?.conjugeJid
          ? [targetLid, targetLid === ficha.conjugeJid && ficha.titularJid ? ficha.titularJid : ficha.conjugeJid]
          : [targetLid],
      });
    } catch (error) {
      console.error(error);
      sendErrorReply("Ocorreu um erro ao tentar verificar o perfil.");
    }
  },
};
