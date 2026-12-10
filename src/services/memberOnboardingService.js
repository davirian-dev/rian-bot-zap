/**
 * Controle de Entrada, Triagem de Perfil no PV e Alerta de Remoção de Membros
 * - Notifica OWNER_LID quando alguém entra no grupo (com número real, perfil e qual ADM adicionou)
 * - Se o membro não tiver nome/perfil salvo, envia boas-vindas no PV pedindo Nome + Perfil (1/2/3)
 * - Captura a resposta no PV, salva em leadCaptor.js e envia o resumo completo para OWNER_LID
 * - Notifica OWNER_LID quando alguém sai ou é removido (informando qual ADM removeu)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OWNER_LID } from "../config.js";
import { CLUB_CATALOG } from "../config/clubCatalog.js";
import { onlyNumbers } from "../utils/index.js";
import { errorLog, infoLog, warningLog } from "../utils/logger.js";
import { atualizarStatusLead, obterLeadPorTelefone } from "./leadCaptor.js";
import { isSavedContact, normalizeJid } from "./savedContacts.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.resolve(__dirname, "../../database/onboarding-membros.json");
const BENEFITS_BANNER_PATH = path.resolve(__dirname, "../../assets/images/club-beneficios.jpg");

const REPLY_WINDOW_MS = 48 * 60 * 60 * 1000; // 48h para responder
const MOD_LOG_DEDUP_MS = 15_000; // evita duplicar log entre comando !ban/!bannegra e evento remove

const ADMIN_GROUP_JID = "120363411995873966@g.us"; // ⚠️ Administradores
const recentModerationActions = new Map();

const IGNORED_GROUP_JIDS = new Set([
  ADMIN_GROUP_JID, // ⚠️ Administradores
  "120363431898938695@g.us", // Teste bot
  "120363434611509227@g.us", // TEST DO BOT
]);

const PERFIL_LABELS = {
  "1": "Casal",
  "2": "Solteiro",
  "3": "Solteira",
};

function isIgnoredGroup(remoteJid, grupoNome = "") {
  if (IGNORED_GROUP_JIDS.has(remoteJid)) return true;
  const norm = String(grupoNome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /administrador|teste|\btest\b/.test(norm);
}

function isPortariaGroup(grupoNome = "") {
  const norm = String(grupoNome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return norm.includes("portaria");
}

function isOwnerOrBot(jid, digits) {
  const ownerDigits = onlyNumbers(OWNER_LID);
  return (
    jid === OWNER_LID ||
    String(jid || "").includes("160602467102822") ||
    (ownerDigits && digits && digits === ownerDigits)
  );
}

function loadStore() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
      return {
        pending: parsed.pending && typeof parsed.pending === "object" ? parsed.pending : {},
        sentAtByKey: parsed.sentAtByKey && typeof parsed.sentAtByKey === "object" ? parsed.sentAtByKey : {},
        pendingRemovalReasons:
          parsed.pendingRemovalReasons && typeof parsed.pendingRemovalReasons === "object"
            ? parsed.pendingRemovalReasons
            : {},
      };
    }
  } catch (err) {
    warningLog(`[Onboarding] Falha ao ler estado: ${err.message}`);
  }
  return { pending: {}, sentAtByKey: {}, pendingRemovalReasons: {} };
}

function saveStore(store) {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
  } catch (err) {
    warningLog(`[Onboarding] Falha ao salvar estado: ${err.message}`);
  }
}

async function resolveJidAndPhone(socket, rawJid, rawData = null) {
  let obj = rawData;
  if (typeof rawData === "string" && rawData.startsWith("{")) {
    try {
      obj = JSON.parse(rawData);
    } catch (_) {}
  }

  const candidates = [];
  if (obj && typeof obj === "object") {
    for (const k of ["phoneNumber", "pn", "jid", "id", "lid"]) {
      if (obj[k]) candidates.push(String(obj[k]));
    }
  }
  if (rawJid) candidates.push(String(rawJid));

  const pnCandidate = candidates.find((c) => c.endsWith("@s.whatsapp.net"));
  if (pnCandidate) {
    const cleanJid = normalizeJid(pnCandidate);
    const fone = cleanJid.replace(/:.*|@.*/g, "");
    const rawLid = normalizeJid(candidates.find((c) => c.endsWith("@lid")) || "");
    return { jid: cleanJid, fone, isLid: false, rawLid };
  }

  const lidCandidate = normalizeJid(candidates.find((c) => c.endsWith("@lid")) || "");
  if (lidCandidate) {
    try {
      const pnJid = await socket?.signalRepository?.lidMapping?.getPNForLID?.(lidCandidate);
      if (typeof pnJid === "string" && pnJid.includes("@")) {
        const cleanPn = normalizeJid(pnJid);
        const fone = cleanPn.replace(/:.*|@.*/g, "");
        return { jid: cleanPn, fone, isLid: false, rawLid: lidCandidate };
      }
    } catch (_) {}
    return { jid: lidCandidate, fone: lidCandidate.replace(/:.*|@.*/g, ""), isLid: true, rawLid: lidCandidate };
  }

  const fallback = normalizeJid(candidates[0] || "");
  return { jid: fallback, fone: fallback.replace(/:.*|@.*/g, ""), isLid: false, rawLid: "" };
}

function isGenericName(nome) {
  if (!nome || typeof nome !== "string") return true;
  const trimmed = nome.trim();
  if (trimmed.length < 2) return true;
  if (/^\d+$/.test(trimmed)) return true;
  if (/^(?:novo\s+)?(?:cliente|membro(?:\s+portaria)?|usu[aá]rio)\s*\(/i.test(trimmed)) return true;
  return false;
}

function hasValidPerfil(perfil) {
  if (!perfil || typeof perfil !== "string") return false;
  return !/em identifica[cç][aã]o|n[aã]o informado/i.test(perfil);
}

function findLead(jid, rawLid, fone) {
  return (
    (jid && obterLeadPorTelefone(jid)) ||
    (rawLid && obterLeadPorTelefone(rawLid)) ||
    (fone && obterLeadPorTelefone(fone)) ||
    null
  );
}

function formatContato(fone, isLid) {
  if (!fone) return "Não identificado";
  return isLid ? `${fone} (LID)` : fone;
}

function parseOnboardingMessage(texto) {
  const clean = String(texto || "").trim();
  if (!clean) return { nome: "", perfil: "" };

  let perfil = "";
  let restante = clean;

  // Tenta extrair perfil por número isolado (1, 2, 3) no início ou fim
  const numMatch =
    clean.match(/^\s*([123])(?:\s*[-–—:,./)]+\s*|\s+)(.+)$/) ||
    clean.match(/^(.+?)(?:\s*[-–—:,./(]+\s*|\s+)([123])\s*\)?\s*$/) ||
    clean.match(/^\s*([123])\s*$/);

  if (numMatch) {
    if (numMatch.length === 2) {
      perfil = PERFIL_LABELS[numMatch[1]] || "";
      restante = "";
    } else if (/^[123]$/.test(numMatch[1])) {
      perfil = PERFIL_LABELS[numMatch[1]] || "";
      restante = numMatch[2] || "";
    } else {
      restante = numMatch[1] || "";
      perfil = PERFIL_LABELS[numMatch[2]] || "";
    }
  }

  // Se não achou por número, tenta por palavra-chave (casal / solteiro / solteira)
  if (!perfil) {
    const norm = clean
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

    if (/\bsolteira\b/.test(norm)) {
      perfil = "Solteira";
      restante = clean.replace(/\b(mulher\s+)?solteira\b/gi, "");
    } else if (/\bsolteiro\b/.test(norm)) {
      perfil = "Solteiro";
      restante = clean.replace(/\b(homem\s+)?solteiro\b/gi, "");
    } else if (/\bcasal\b/.test(norm)) {
      perfil = "Casal";
      restante = clean.replace(/\bcasal(\s+liberal)?\b/gi, "");
    }
  }

  const nome = restante
    .replace(/^[\s\-–—:,./()]+|[\s\-–—:,./()]+$/g, "")
    .replace(/^(meu nome [eé]|me chamo|somos|sou o|sou a|sou)\s+/i, "")
    .trim();

  const nomeValido =
    nome.length >= 2 && nome.length <= 60 && !/[?？]/.test(nome) && !isGenericName(nome)
      ? nome
      : "";

  return {
    nome: nomeValido,
    perfil,
  };
}

export async function notificarEntradaMembro({
  socket,
  remoteJid,
  userLid,
  data,
  author,
  grupoNome = "",
}) {
  try {
    if (!socket || !OWNER_LID || !remoteJid?.endsWith("@g.us")) return;
    if (isIgnoredGroup(remoteJid, grupoNome)) return;

    const member = await resolveJidAndPhone(socket, userLid, data);
    if (!member.jid || isOwnerOrBot(member.jid, onlyNumbers(member.fone))) return;

    const adm = author ? await resolveJidAndPhone(socket, author) : null;
    const admLead = adm ? findLead(adm.jid, adm.rawLid, adm.fone) : null;
    const admSaved = adm ? isSavedContact([adm.jid, adm.rawLid, adm.fone]) : null;
    const admNome =
      (admSaved?.name && !isGenericName(admSaved.name) ? admSaved.name.trim() : "") ||
      (admLead?.nome && !isGenericName(admLead.nome) ? admLead.nome : "");
    const admLabel = adm?.fone
      ? admNome
        ? `${admNome} (${formatContato(adm.fone, adm.isLid)})`
        : formatContato(adm.fone, adm.isLid)
      : "Link de convite / Não informado";

    const savedContact = isSavedContact([member.jid, member.rawLid, member.fone]);
    const lead = findLead(member.jid, member.rawLid, member.fone);
    const nomeAgenda = savedContact?.name && !isGenericName(savedContact.name) ? savedContact.name.trim() : "";
    const nomeLead = lead && !isGenericName(lead.nome) ? lead.nome : "";
    const temNome = Boolean(nomeAgenda || nomeLead);
    const temPerfil = Boolean(lead && hasValidPerfil(lead.perfil));

    const nomeExibir = nomeAgenda || nomeLead || "Ainda não identificado";
    const perfilExibir = temPerfil ? lead.perfil : "Ainda não identificado";
    const precisaTriagem = !savedContact && (!temNome || !temPerfil);

    let statusTriagem = savedContact
      ? "✅ Contato salvo na agenda (sem triagem no PV)"
      : "✅ Cadastro já identificado";

    if (precisaTriagem) {
      const store = loadStore();
      const now = Date.now();
      const dedupKey = onlyNumbers(member.fone) || member.jid;
      const allMemberKeys = [
        ...new Set(
          [
            dedupKey,
            onlyNumbers(member.fone),
            onlyNumbers(member.rawLid),
            member.jid,
            member.rawLid,
          ].filter(Boolean),
        ),
      ];
      const alreadyAsked = allMemberKeys.some((k) => Number(store.sentAtByKey[k] || 0) > 0);

      if (alreadyAsked) {
        statusTriagem = "✅ Triagem no PV já enviada anteriormente (não repetir)";
      } else {
        const isPortaria = isPortariaGroup(grupoNome);
        const msgPv = isPortaria
          ? `Olá! Seja bem-vindo(a) à *${grupoNome || "Portaria | Club Casalzaum"}*! 🔑🥂\n\n` +
            `Aqui é a nossa *recepção e triagem*. O *Club Casalzaum* é uma comunidade exclusiva do *meio liberal adulto (+18)* — swing, ménage e encontros liberais com total sigilo e respeito — com 12 subgrupos temáticos (resenha, prévias, festas e encontros reais). O movimento rola lá dentro após a liberação.\n\n` +
            `Para fazer sua triagem e eu já salvar seu contato, me responde aqui com *seu nome* e o *número do seu perfil*:\n\n` +
            `*1* - Casal 👫\n` +
            `*2* - Solteiro 🙋‍♂️\n` +
            `*3* - Solteira 🙋‍♀️\n\n` +
            `_Exemplo: João e Maria - 1_\n\n` +
            `🌐 Se preferir, você também já pode montar seu perfil / triagem pelo nosso site:\n${CLUB_CATALOG.links.portal}`
          : `Seja bem-vindo(a) ao grupo *${grupoNome || "Club Casalzaum"}*! 🎉\n\n` +
            `Para eu salvar seu contato direitinho, me responde aqui com *seu nome* e o *número do seu perfil*:\n\n` +
            `*1* - Casal 👫\n` +
            `*2* - Solteiro 🙋‍♂️\n` +
            `*3* - Solteira 🙋‍♀️\n\n` +
            `_Exemplo: João e Maria - 1_`;

        try {
          await socket.sendMessage(member.jid, { text: msgPv });
          for (const k of allMemberKeys) {
            store.sentAtByKey[k] = now;
          }
          store.pending[dedupKey] = {
            jid: member.jid,
            rawLid: member.rawLid || "",
            fone: member.fone,
            isLid: member.isLid,
            grupoNome: grupoNome || remoteJid,
            isPortaria,
            admLabel,
            nome: temNome ? lead.nome : "",
            perfil: temPerfil ? lead.perfil : "",
            createdAt: now,
          };
          saveStore(store);
          statusTriagem = "📩 Boas-vindas enviada no PV (aguardando nome e perfil)";
          infoLog(`[Onboarding] Boas-vindas enviada no PV para ${member.fone} (grupo: ${grupoNome || remoteJid}).`);
        } catch (err) {
          statusTriagem = "⚠️ Não foi possível enviar no PV";
          warningLog(`[Onboarding] Falha ao enviar boas-vindas no PV para ${member.jid}: ${err.message}`);
        }
      }
    }

    const alerta =
      `🆕 *Novo membro entrou no grupo*\n` +
      `👥 *Grupo:* ${grupoNome || remoteJid}\n` +
      `👤 *Nome:* ${nomeExibir}\n` +
      `📱 *Contato:* ${formatContato(member.fone, member.isLid)}\n` +
      `🏷️ *Perfil:* ${perfilExibir}\n` +
      `🛡️ *Adicionado por:* ${admLabel}\n` +
      `📌 *Status:* ${statusTriagem}`;

    await socket.sendMessage(OWNER_LID, { text: alerta });
  } catch (err) {
    errorLog(`[Onboarding] Erro em notificarEntradaMembro: ${err.message}`);
  }
}

export async function handleOnboardingReply(socket, webMessage, texto) {
  try {
    const remoteJid = webMessage?.key?.remoteJid;
    if (!remoteJid || remoteJid.endsWith("@g.us")) return false;

    const store = loadStore();
    const now = Date.now();

    // Limpa pendências expiradas
    let dirty = false;
    for (const [k, item] of Object.entries(store.pending)) {
      if (!item?.createdAt || now - item.createdAt > REPLY_WINDOW_MS) {
        delete store.pending[k];
        dirty = true;
      }
    }

    const altJid = webMessage?.key?.remoteJidAlt || "";
    const resolved = await resolveJidAndPhone(socket, remoteJid, altJid ? { jid: altJid, lid: remoteJid } : null);
    const keysToTry = [
      onlyNumbers(resolved.fone),
      onlyNumbers(remoteJid),
      onlyNumbers(altJid),
      resolved.jid,
      remoteJid,
    ].filter(Boolean);

    let matchedKey = null;
    for (const k of keysToTry) {
      if (store.pending[k]) {
        matchedKey = k;
        break;
      }
    }

    if (!matchedKey) {
      // Fallback por rawLid salvo na pendência
      for (const [k, item] of Object.entries(store.pending)) {
        if (item.rawLid === remoteJid || item.jid === remoteJid || (altJid && item.jid === altJid)) {
          matchedKey = k;
          break;
        }
      }
    }

    if (!matchedKey) {
      if (dirty) saveStore(store);
      return false;
    }

    const item = store.pending[matchedKey];

    // Etapa 2 (Solteiro na Portaria): trata resposta 1 / 2 / 3 do menu de conversão
    if (item.stage === "solteiro_offer") {
      const norm = String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

      const isOpcao1 =
        /^1\b/.test(norm) ||
        /\b(plano|planos|valor|valores|preco|passe|pagar|checkout|link|pix)\b/.test(norm);
      const isOpcao2 =
        /^2\b/.test(norm) ||
        /\b(criador|criadora|amiga|isento|isencao|gratuito|gratis)\b/.test(norm);
      const isOpcao3 =
        /^3\b/.test(norm) ||
        /\b(duvida|duvidas|pergunta)\b/.test(norm);

      delete store.pending[matchedKey];
      saveStore(store);

      if (isOpcao1) {
        const msgPlanos =
          `Perfeito, *${item.nome}*! 🔥 Aqui estão os planos do *Passe de Acesso* (liberação imediata após o comprovante):\n\n` +
          `💎 *Plano Semestral (6 meses):* de ~${CLUB_CATALOG.precos.semestralDe}~ por *${CLUB_CATALOG.precos.semestralPor}* (~R$ 11/mês)\n` +
          `🔗 Cartão ou Pix (Mercado Pago): ${CLUB_CATALOG.links.mercadoPagoSemestral}\n\n` +
          `👑 *Plano Anual (12 meses):* de ~${CLUB_CATALOG.precos.anualDe}~ por *${CLUB_CATALOG.precos.anualPor}* (menos de R$ 10/mês)\n` +
          `🔗 Cartão ou Pix (Mercado Pago): ${CLUB_CATALOG.links.mercadoPagoAnual}\n\n` +
          `📲 *Prefere Pix direto?*\n` +
          `Chave (${CLUB_CATALOG.pix.casalzaum.tipo}): \`${CLUB_CATALOG.pix.casalzaum.chave}\` (${CLUB_CATALOG.pix.casalzaum.titular})\n\n` +
          `Assim que finalizar, manda o comprovante aqui mesmo que eu já libero seu acesso aos grupos! ✅`;

        await socket.sendMessage(remoteJid, { text: msgPlanos });

        if (OWNER_LID) {
          await socket.sendMessage(OWNER_LID, {
            text:
              `💳 *Lead pediu checkout (Solteiro)!*\n` +
              `👤 *Nome:* ${item.nome}\n` +
              `📱 *Contato:* ${formatContato(item.fone, item.isLid)}`,
          });
        }

        infoLog(`[Onboarding] Planos enviados para ${item.nome} (${item.fone})`);
        return true;
      }

      if (isOpcao2) {
        const msgIsencao =
          `Show, *${item.nome}*! 🎉 Para validar sua *isenção* e liberar os grupos internos:\n\n` +
          `• *Se for Criador +18:* manda aqui o link do seu perfil (Privacy, OnlyFans, X ou Instagram +18)\n` +
          `• *Se for entrar com amiga solteira:* manda o contato de WhatsApp *dela* aqui ou pede pra ela mandar um oi na Portaria pra fazer a triagem dela também.\n\n` +
          `Só pra deixar alinhado: o acesso de vocês é liberado *junto após a triagem dela*, e a sua permanência nos grupos depende da presença dela, beleza? ✅`;

        await socket.sendMessage(remoteJid, { text: msgIsencao });

        if (OWNER_LID) {
          await socket.sendMessage(OWNER_LID, {
            text:
              `🆓 *Lead solicitou isenção (Solteiro)!*\n` +
              `👤 *Nome:* ${item.nome}\n` +
              `📱 *Contato:* ${formatContato(item.fone, item.isLid)}`,
          });
        }

        infoLog(`[Onboarding] Isenção solicitada por ${item.nome} (${item.fone})`);
        return true;
      }

      if (isOpcao3) {
        await socket.sendMessage(remoteJid, {
          text: `Claro, *${item.nome}*! 😊 Pode mandar sua dúvida aqui que eu já te respondo.`,
        });
        return true;
      }

      // Texto livre (ex.: mandou a dúvida direto): libera para o fluxo normal responder
      return false;
    }

    if (isGenericName(item.nome)) {
      item.nome = "";
      dirty = true;
    }

    const parsed = parseOnboardingMessage(texto);

    // Se a mensagem atual não trouxe nem nome nem perfil compreensível (ex.: pergunta ou "?"), não trava nem entra em loop
    if (!parsed.nome && !parsed.perfil) {
      if (dirty) saveStore(store);
      return false;
    }

    if (parsed.perfil) item.perfil = parsed.perfil;
    if (parsed.nome) item.nome = parsed.nome;

    if (item.perfil && !item.nome) {
      saveStore(store);
      await socket.sendMessage(remoteJid, {
        text: `Perfeito, anotei *${item.perfil}*! 👍\nAgora me diz só *seu nome* (ou o nome do casal) para eu salvar o contato.`,
      });
      return true;
    }

    if (item.nome && !item.perfil) {
      saveStore(store);
      await socket.sendMessage(remoteJid, {
        text:
          `Prazer, *${item.nome}*! 😊\n` +
          `Só falta me dizer o número do seu perfil:\n\n` +
          `*1* - Casal 👫\n` +
          `*2* - Solteiro 🙋‍♂️\n` +
          `*3* - Solteira 🙋‍♀️`,
      });
      return true;
    }

    // Completo: tem nome e perfil
    const finalJid = resolved.jid || item.jid || remoteJid;
    const finalFone = resolved.fone || item.fone;
    const finalIsLid = resolved.isLid && item.isLid;

    atualizarStatusLead(finalJid, "Membro no Grupo", {
      nome: item.nome,
      perfil: item.perfil,
      followUpEnviado: true,
    });

    const isPortaria = Boolean(item.isPortaria || isPortariaGroup(item.grupoNome));

    if (isPortaria && item.perfil === "Solteiro") {
      store.pending[matchedKey] = {
        ...item,
        jid: finalJid,
        fone: finalFone,
        isLid: finalIsLid,
        stage: "solteiro_offer",
        createdAt: now,
      };
    } else {
      delete store.pending[matchedKey];
    }
    saveStore(store);

    let confirmacaoPv = `Show, *${item.nome}*! ✅ Já salvei seu contato como *${item.perfil}*. Seja muito bem-vindo(a)! 🎉`;

    if (isPortaria) {
      if (item.perfil === "Solteiro") {
        confirmacaoPv =
          `Show, *${item.nome}*! ✅ Já salvei seu contato como *Solteiro*.\n\n` +
          `O *Club Casalzaum* é uma comunidade fechada do *meio liberal (+18)* com *12 subgrupos* (Salvador & Região, Festas, Prévias, 40+, Encontros Reais e resenha diária com casais e solteiras reais — tudo verificado e sem fake).\n\n` +
          `Para manter o ambiente seguro e sem curiosos, homens solteiros entram com um *passe de acesso simbólico (cerca de R$ 11/mês no plano semestral)*.\n\n` +
          `Como você quer seguir? Responde só o número:\n` +
          `*1* - Quero ver os planos e liberar meu acesso\n` +
          `*2* - Sou Criador +18 ou vou entrar com amiga solteira _(isento)_\n` +
          `*3* - Tenho uma dúvida antes\n\n` +
          `🌐 Conheça o Clube: ${CLUB_CATALOG.links.portal}`;
      } else {
        const detalheVerificacao =
          item.perfil === "Casal"
            ? "uma foto simples de ambos juntos com 👍 *ou* um áudio de 5s falando nome e cidade (se não estiverem juntos agora, podem mandar mais tarde sem pressa!)"
            : "uma foto simples com 👍 *ou* um áudio de 5s falando nome e cidade";
        confirmacaoPv =
          `Show, *${item.nome}*! ✅ Já salvei seu contato como *${item.perfil}*.\n\n` +
          `A entrada para *${item.perfil}* na nossa comunidade do *meio liberal (+18)* é *100% gratuita*! 🎉\n` +
          `Lá dentro vocês têm acesso aos *12 subgrupos temáticos* (Salvador & Região, Festas, Prévias, 40+, Encontros Reais, espaço exclusivo *Só Elas* e Telegram VIP — tudo verificado e com total sigilo).\n\n` +
          `Para liberar seu acesso (confirmação anti-fake 100% sigilosa, nunca divulgada), basta enviar aqui ${detalheVerificacao}.\n\n` +
          `🌐 Quer conhecer melhor ou montar sua ficha pelo site?\n${CLUB_CATALOG.links.portal}`;
      }
    }

    if (isPortaria && fs.existsSync(BENEFITS_BANNER_PATH)) {
      await socket.sendMessage(remoteJid, {
        image: fs.readFileSync(BENEFITS_BANNER_PATH),
        caption: confirmacaoPv,
      });
    } else {
      await socket.sendMessage(remoteJid, {
        text: confirmacaoPv,
      });
    }

    if (OWNER_LID) {
      const resumo =
        `✅ *Novo membro identificado!*\n` +
        `👤 *Nome:* ${item.nome}\n` +
        `📱 *Contato:* ${formatContato(finalFone, finalIsLid)}\n` +
        `🏷️ *Perfil:* ${item.perfil}\n` +
        `👥 *Grupo:* ${item.grupoNome}\n` +
        `🛡️ *Adicionado por:* ${item.admLabel}`;
      await socket.sendMessage(OWNER_LID, { text: resumo });
    }

    infoLog(`[Onboarding] Cadastro concluído: ${item.nome} (${item.perfil}) - ${finalFone}`);
    return true;
  } catch (err) {
    errorLog(`[Onboarding] Erro em handleOnboardingReply: ${err.message}`);
    return false;
  }
}

export async function notificarRemocaoMembro({
  socket,
  remoteJid,
  userLid,
  data,
  author,
  grupoNome = "",
}) {
  try {
    if (!socket || !OWNER_LID || !remoteJid?.endsWith("@g.us")) return;
    if (isIgnoredGroup(remoteJid, grupoNome)) return;

    const member = await resolveJidAndPhone(socket, userLid, data);
    if (!member.jid || isOwnerOrBot(member.jid, onlyNumbers(member.fone))) return;

    const memberDigits = onlyNumbers(member.fone);
    const dedupKeys = [
      memberDigits && `${remoteJid}:${memberDigits}`,
      member.rawLid && `${remoteJid}:${onlyNumbers(member.rawLid)}`,
    ].filter(Boolean);
    const now = Date.now();
    if (
      dedupKeys.some((k) => {
        const ts = recentModerationActions.get(k);
        return ts && now - ts < MOD_LOG_DEDUP_MS;
      })
    ) {
      return;
    }

    const adm = author ? await resolveJidAndPhone(socket, author) : null;
    const admDigits = onlyNumbers(adm?.fone || author);
    const sameAsMember = Boolean(
      (admDigits && memberDigits && admDigits === memberDigits) ||
      (adm?.rawLid && member.rawLid && adm.rawLid === member.rawLid)
    );
    const foiRemovidoPorAdm = Boolean(admDigits && !sameAsMember);

    const lead = findLead(member.jid, member.rawLid, member.fone);
    const nome = lead?.nome && !isGenericName(lead.nome) ? lead.nome : "Não cadastrado";
    const perfil = lead?.perfil && hasValidPerfil(lead.perfil) ? lead.perfil : "Não identificado";

    let motivoLinha = "🚪 *Motivo:* Saiu voluntariamente";
    let admLabel = "";
    if (foiRemovidoPorAdm && adm) {
      const admLead = findLead(adm.jid, adm.rawLid, adm.fone);
      admLabel =
        admLead?.nome && !isGenericName(admLead.nome)
          ? `${admLead.nome} (${formatContato(adm.fone, adm.isLid)})`
          : formatContato(adm.fone, adm.isLid);
      motivoLinha = `🛡️ *Removido por ADM:* ${admLabel}`;
    }

    const titulo = foiRemovidoPorAdm
      ? "🚫 *Membro removido do grupo*"
      : "👋 *Membro saiu do grupo*";

    const alerta =
      `${titulo}\n` +
      `👥 *Grupo:* ${grupoNome || remoteJid}\n` +
      `👤 *Nome:* ${nome}\n` +
      `📱 *Contato:* ${formatContato(member.fone, member.isLid)}\n` +
      `🏷️ *Perfil:* ${perfil}\n` +
      `${motivoLinha}`;

    await socket.sendMessage(OWNER_LID, { text: alerta });
    if (foiRemovidoPorAdm && remoteJid !== ADMIN_GROUP_JID) {
      try {
        const admMentionJid = adm?.rawLid || adm?.jid || author;
        const admMentionNum = onlyNumbers(admMentionJid);
        const alertaAdm =
          `${alerta}\n\n` +
          (admMentionNum
            ? `💬 *@${admMentionNum}*, responda esta mensagem informando o motivo da remoção.`
            : `💬 Responda esta mensagem informando o motivo da remoção.`);

        const sent = await socket.sendMessage(ADMIN_GROUP_JID, {
          text: alertaAdm,
          mentions: admMentionJid ? [admMentionJid] : [],
        });

        const sentId = sent?.key?.id;
        if (sentId) {
          const store = loadStore();
          store.pendingRemovalReasons[sentId] = {
            grupoNome: grupoNome || remoteJid,
            memberNome: nome,
            memberContato: formatContato(member.fone, member.isLid),
            memberPerfil: perfil,
            admJid: admMentionJid || "",
            admLabel,
            createdAt: Date.now(),
          };
          saveStore(store);
        }
      } catch (err) {
        warningLog(`[Onboarding] Falha ao enviar log de remoção ao grupo de ADMs: ${err.message}`);
      }
    }
  } catch (err) {
    errorLog(`[Onboarding] Erro em notificarRemocaoMembro: ${err.message}`);
  }
}

export async function handleRemovalReasonReply(socket, webMessage, texto) {
  try {
    const groupJid = webMessage?.key?.remoteJid;
    if (groupJid !== ADMIN_GROUP_JID) return false;

    const motivo = String(texto || "").trim();
    if (!motivo || /^[!/=]/.test(motivo)) return false;

    const quotedId =
      webMessage?.message?.extendedTextMessage?.contextInfo?.stanzaId || "";
    if (!quotedId) return false;

    const store = loadStore();
    const now = Date.now();
    const EXPIRY_MS = 24 * 60 * 60 * 1000;

    let dirty = false;
    for (const [k, item] of Object.entries(store.pendingRemovalReasons)) {
      if (!item?.createdAt || now - item.createdAt > EXPIRY_MS) {
        delete store.pendingRemovalReasons[k];
        dirty = true;
      }
    }

    const pending = store.pendingRemovalReasons[quotedId];
    if (!pending) {
      if (dirty) saveStore(store);
      return false;
    }

    delete store.pendingRemovalReasons[quotedId];
    saveStore(store);

    const responderJid =
      webMessage?.key?.participant || (webMessage?.key?.fromMe ? OWNER_LID : "");
    const responder = responderJid
      ? await resolveJidAndPhone(socket, responderJid)
      : null;
    const responderLead = responder
      ? findLead(responder.jid, responder.rawLid, responder.fone)
      : null;
    const responderLabel = responder?.fone
      ? responderLead?.nome && !isGenericName(responderLead.nome)
        ? `${responderLead.nome} (${formatContato(responder.fone, responder.isLid)})`
        : formatContato(responder.fone, responder.isLid)
      : pending.admLabel;

    await socket.sendMessage(
      ADMIN_GROUP_JID,
      { text: `✅ *Motivo registrado:* ${motivo}` },
      { quoted: webMessage },
    );

    if (OWNER_LID) {
      const resumo =
        `📝 *Motivo de remoção registrado*\n` +
        `👥 *Grupo:* ${pending.grupoNome}\n` +
        `👤 *Membro:* ${pending.memberNome}\n` +
        `📱 *Contato:* ${pending.memberContato}\n` +
        `🏷️ *Perfil:* ${pending.memberPerfil}\n` +
        `📌 *Motivo:* ${motivo}\n` +
        `🛡️ *Informado por:* ${responderLabel}`;
      await socket.sendMessage(OWNER_LID, { text: resumo });
    }

    infoLog(`[Onboarding] Motivo de remoção registrado (${pending.grupoNome}): ${motivo}`);
    return true;
  } catch (err) {
    errorLog(`[Onboarding] Erro em handleRemovalReasonReply: ${err.message}`);
    return false;
  }
}

export async function registrarLogModeracao({
  socket,
  tipo = "ban",
  grupoJid = "",
  targetJid = "",
  admJid = "",
  motivo = "",
  extra = "",
}) {
  try {
    if (!socket) return;

    let grupoNome = grupoJid || "Privado";
    if (grupoJid && grupoJid.endsWith("@g.us")) {
      try {
        const meta = await socket.groupMetadata(grupoJid);
        if (meta?.subject) grupoNome = meta.subject;
      } catch (_) {}
    }

    const member = await resolveJidAndPhone(socket, targetJid);
    const lead = findLead(member.jid, member.rawLid, member.fone);
    const nome = lead?.nome && !isGenericName(lead.nome) ? lead.nome : "Não cadastrado";
    const perfil = lead?.perfil && hasValidPerfil(lead.perfil) ? lead.perfil : "Não identificado";

    const adm = admJid ? await resolveJidAndPhone(socket, admJid) : null;
    const admLead = adm ? findLead(adm.jid, adm.rawLid, adm.fone) : null;
    const admLabel = adm?.fone
      ? admLead?.nome && !isGenericName(admLead.nome)
        ? `${admLead.nome} (${formatContato(adm.fone, adm.isLid)})`
        : formatContato(adm.fone, adm.isLid)
      : "Não identificado";

    if (grupoJid && (tipo === "ban" || tipo === "blacklist" || tipo === "warn_ban")) {
      const now = Date.now();
      const digits = onlyNumbers(member.fone);
      const rawLidDigits = onlyNumbers(member.rawLid);
      if (digits) recentModerationActions.set(`${grupoJid}:${digits}`, now);
      if (rawLidDigits) recentModerationActions.set(`${grupoJid}:${rawLidDigits}`, now);
      if (recentModerationActions.size > 200) {
        for (const [k, ts] of recentModerationActions) {
          if (now - ts >= MOD_LOG_DEDUP_MS) recentModerationActions.delete(k);
        }
      }
    }

    const titulos = {
      ban: "🚫 *Log de Moderação — Remoção (!ban)*",
      warn: "⚠️ *Log de Moderação — Advertência (!adv)*",
      warn_ban: "🚫 *Log de Moderação — Removido por Limite de Advertências*",
      blacklist: "⛔ *Log de Moderação — Lista Negra (!bannegra)*",
    };

    const linhas = [
      titulos[tipo] || "🛡️ *Log de Moderação*",
      `👥 *Grupo:* ${grupoNome}`,
      `👤 *Membro:* ${nome}`,
      `📱 *Contato:* ${formatContato(member.fone, member.isLid)}`,
      `🏷️ *Perfil:* ${perfil}`,
      `📌 *Motivo:* ${motivo || "Não informado"}`,
      `🛡️ *ADM responsável:* ${admLabel}`,
    ];
    if (extra) linhas.push(extra);

    const texto = linhas.join("\n");

    if (OWNER_LID) {
      await socket.sendMessage(OWNER_LID, { text: texto });
    }
    if (grupoJid !== ADMIN_GROUP_JID) {
      try {
        await socket.sendMessage(ADMIN_GROUP_JID, { text: texto });
      } catch (err) {
        warningLog(`[Onboarding] Falha ao enviar log de moderação ao grupo de ADMs: ${err.message}`);
      }
    }
  } catch (err) {
    errorLog(`[Onboarding] Erro em registrarLogModeracao: ${err.message}`);
  }
}
