/**
 * Serviço de Follow-up Único e Discreto para Leads do Club Casalzaum
 * Envia no máximo 1 lembrete educado (entre 3h e 24h após o contato)
 * apenas para leads novos não salvos na agenda que pararam no meio da triagem.
 */

import { OWNER_LID } from "../config.js";
import { errorLog, infoLog } from "../utils/logger.js";
import { recordMessage } from "./aiChatbot.js";
import { atualizarStatusLead, lerTriagens } from "./leadCaptor.js";
import { isSavedContact } from "./savedContacts.js";

const CHECK_INTERVAL_MS = 15 * 60 * 1000;
const MIN_DELAY_MS = 3 * 60 * 60 * 1000;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_PER_CYCLE = 3;

let activeSocket = null;
let intervalHandle = null;

function isHorarioPermitidoBrasil(now = new Date()) {
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const horaBrasil = new Date(utc - 3 * 3600000).getHours();
  return horaBrasil >= 9 && horaBrasil < 22;
}

export function montarMensagemFollowUp(lead) {
  const perfilLower = String(lead?.perfil || "").toLowerCase();
  const isSolteiroComum =
    !perfilLower.includes("casal") &&
    !perfilLower.includes("criador") &&
    (perfilLower.includes("homem") || perfilLower.includes("solteiro"));

  if (isSolteiroComum) {
    return "Oi! Passando só pra saber se ficou alguma dúvida sobre os passes do Club Casalzaum 😊 Se quiser seguir, estamos por aqui — sem pressa!";
  }

  if (lead?.fichaRecebida) {
    return "Oi! Passando só pra lembrar que a ficha já tá certinha aqui 😊 Quando puder mandar a foto simples com 👍 ou áudio de 5s, a gente já libera o acesso nos grupos!";
  }

  return "Oi! Se ainda quiser entrar no Club Casalzaum, nem precisa copiar a ficha se tiver corrido 😊 Pode mandar solto mesmo: se são casal ou solteira, idade(s) e cidade! Sem pressa.";
}

function resolverJidLead(lead) {
  if (lead?.jid) return lead.jid;
  const fone = String(lead?.fone || "").replace(/\D/g, "");
  if (fone.length >= 10 && fone.length <= 13) {
    return `${fone}@s.whatsapp.net`;
  }
  return "";
}

export function isElegivelFollowUp(lead, nowMs = Date.now()) {
  const targetJid = resolverJidLead(lead);
  if (!lead || !targetJid || !lead.createdAt) return false;
  if (targetJid.endsWith("@g.us") || targetJid === OWNER_LID || targetJid.includes("160602467102822")) {
    return false;
  }
  if (lead.followUpEnviado || lead.verificacaoRecebida) return false;

  const statusLower = String(lead.status || "").toLowerCase();
  if (
    statusLower.includes("liberado") ||
    statusLower.includes("aprovad") ||
    statusLower.includes("membro") ||
    statusLower.includes("grupo") ||
    statusLower.includes("portaria")
  ) {
    return false;
  }

  const origemLower = String(lead.origem || "").toLowerCase();
  if (origemLower.startsWith("grupo:")) {
    return false;
  }

  const ageMs = nowMs - Number(lead.createdAt);
  if (ageMs < MIN_DELAY_MS || ageMs > MAX_AGE_MS) return false;

  if (isSavedContact([targetJid, lead.fone])) return false;

  return true;
}

export async function executarCicloFollowUp(socket = activeSocket) {
  if (!socket || !isHorarioPermitidoBrasil()) return 0;

  const triagens = lerTriagens();
  const nowMs = Date.now();
  let enviados = 0;

  for (const lead of triagens) {
    if (enviados >= MAX_PER_CYCLE) break;
    if (!isElegivelFollowUp(lead, nowMs)) continue;

    const targetJid = resolverJidLead(lead);
    const texto = montarMensagemFollowUp(lead);
    try {
      atualizarStatusLead(targetJid, lead.status, { followUpEnviado: true });
      await socket.sendMessage(targetJid, { text: texto });
      recordMessage(targetJid, "assistant", texto);
      enviados += 1;
      infoLog(`[FollowUp] Lembrete único enviado para ${lead.nome || lead.fone}.`);
      await new Promise((r) => setTimeout(r, 3000));
    } catch (err) {
      errorLog(`[FollowUp] Falha ao enviar lembrete para ${targetJid}: ${err.message}`);
    }
  }

  return enviados;
}

export function iniciarFollowUpLeads(socket) {
  activeSocket = socket;
  if (intervalHandle) return;

  intervalHandle = setInterval(() => {
    executarCicloFollowUp().catch((err) => {
      errorLog(`[FollowUp] Erro no ciclo automático: ${err.message}`);
    });
  }, CHECK_INTERVAL_MS);

  if (typeof intervalHandle.unref === "function") {
    intervalHandle.unref();
  }
  infoLog("[FollowUp] Serviço de lembrete único automático iniciado (intervalo: 15 min, janela: 09h-22h).");
}
