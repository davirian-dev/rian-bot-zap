/**
 * Convite discreto para criar perfil (!setperfil) no PV
 * - Só membros dos grupos da comunidade (fora Portaria/Administradores) sem perfil criado
 * - Intervalo aleatório de 2-3 min entre envios, janela 07:00-21:30 BRT
 * - Mensagem personalizada (nome + tipo) com 3 textos rotativos
 * - Estado em database/convite-perfil-state.json (não repete quem já recebeu)
 * - Quem criar o perfil no meio do caminho sai da fila automaticamente
 * - Pausa por 1h e avisa o dono se falhar 3x seguidas; avisa ao concluir
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OWNER_LID } from "../config.js";
import { getActiveSocket } from "../connection.js";
import { onlyNumbers } from "../utils/index.js";
import { errorLog, infoLog, warningLog } from "../utils/logger.js";
import { pessoaAindaEmGrupoOficial } from "./groupMembersSaver.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTATOS_FILE = path.resolve(__dirname, "../../database/contatos-grupos.json");
const PERFIS_FILE = path.resolve(__dirname, "../../database/perfis-criadores.json");
const STATE_FILE = path.resolve(__dirname, "../../database/convite-perfil-state.json");

const CHECK_INTERVAL_MS = 30_000;
const MIN_GAP_MS = 2 * 60 * 1000;
const MAX_GAP_MS = 3 * 60 * 1000;
const MAX_FALHAS_SEGUIDAS = 3;
const PAUSA_FALHA_MS = 60 * 60 * 1000;

let activeSocket = null;
let intervalHandle = null;

function getNowBR() {
  const now = new Date();
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  const [h, m] = hourStr.split(":").map(Number);
  return { hour: h || 0, minute: m || 0, nowMs: now.getTime() };
}

function isHorarioPermitidoBR({ hour, minute }) {
  const mins = hour * 60 + minute;
  return mins >= 7 * 60 && mins <= 21 * 60 + 30;
}

function loadJson(file, fallback) {
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch (err) {
    warningLog(`[ConvitePerfil] Falha ao ler ${path.basename(file)}: ${err.message}`);
  }
  return fallback;
}

function loadState() {
  const s = loadJson(STATE_FILE, {});
  return {
    sent: s.sent && typeof s.sent === "object" ? s.sent : {},
    nextSendAt: Number(s.nextSendAt || 0),
    pausedUntil: Number(s.pausedUntil || 0),
    failures: Number(s.failures || 0),
    templateIdx: Number(s.templateIdx || 0),
    done: Boolean(s.done),
  };
}

function saveState(state) {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (err) {
    warningLog(`[ConvitePerfil] Falha ao salvar estado: ${err.message}`);
  }
}

function normalizeStr(v) {
  return String(v || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

function tipoDoPerfil(perfilRaw) {
  const s = normalizeStr(perfilRaw);
  if (s.includes("trisal")) return "Trisal";
  if (s.includes("casal")) return "Casal";
  if (s.includes("solteira")) return "Solteira";
  if (s.includes("solteiro")) return "Solteiro";
  return "";
}

function nomeUtil(nomeRaw) {
  let nome = String(nomeRaw || "").replace(/\s+/g, " ").trim();
  // "Obrigado, Nome Alexandro: 2" -> "Alexandro"
  const extraido = nome.match(/nome[:\s]+([\p{L}][\p{L}'-]*)/iu);
  if (extraido && /obrigad|nome:/i.test(nome)) nome = extraido[1];
  nome = nome
    .replace(/^[\d\s\-_.•·]+/, "")
    .replace(/[^\p{L}\s'-]+$/u, "")
    .trim();
  if (!nome || /^membro\b/i.test(nome) || /^cliente\b/i.test(nome)) return "";
  // Nome salvo no WhatsApp às vezes é frase de saudação/status, não nome de pessoa
  if (/\d/.test(nome)) return "";
  if (nome.split(/\s+/).length > 4) return "";
  const norm = normalizeStr(nome);
  if (/(bom dia|boa tarde|boa noite|meus bens|meus amores|obrigad|gratidao|deus|abencoad|feliz|ao mesmo tempo|\bkk+\b|rsrs)/.test(norm)) {
    return "";
  }
  return nome;
}

function primeiroNome(nome) {
  const token = (String(nome || "").split(/\s+/).find((t) => /\p{L}/u.test(t)) || "").replace(/[^\p{L}'-]/gu, "");
  if (!token) return "";
  return token.charAt(0).toUpperCase() + token.slice(1);
}

function montarFila(state) {
  const contatos = loadJson(CONTATOS_FILE, []);
  const perfis = loadJson(PERFIS_FILE, {});

  const idsComPerfil = new Set();
  for (const [k, v] of Object.entries(perfis || {})) {
    idsComPerfil.add(onlyNumbers(k));
    if (v && typeof v === "object") {
      idsComPerfil.add(onlyNumbers(v.jid || ""));
      idsComPerfil.add(onlyNumbers(v.id || ""));
    }
  }
  idsComPerfil.delete("");

  const ownerDigits = onlyNumbers(OWNER_LID);
  const membros = new Map();

  for (const c of Array.isArray(contatos) ? contatos : []) {
    const grupoNome = normalizeStr(c?.grupoNome);
    if (grupoNome.includes("portaria") || grupoNome.includes("administradores")) continue;

    const fone = onlyNumbers(c?.fone);
    if (!fone || fone === ownerDigits) continue;

    let m = membros.get(fone);
    if (!m) {
      m = { fone, ids: new Set(), nome: "", tipo: "", admin: false };
      membros.set(fone, m);
    }
    m.ids.add(fone);
    const jidDigits = onlyNumbers(c?.jid);
    if (jidDigits) m.ids.add(jidDigits);
    if (c?.isAdmin) m.admin = true;
    const nome = nomeUtil(c?.nome);
    if (nome && !m.nome) m.nome = nome;
    const tipo = tipoDoPerfil(c?.perfil);
    if (tipo && !m.tipo) m.tipo = tipo;
  }

  const fila = [];
  for (const m of membros.values()) {
    if (m.admin) continue;
    if (state.sent[m.fone]) continue;
    let temPerfil = false;
    for (const id of m.ids) {
      if (idsComPerfil.has(id)) { temPerfil = true; break; }
    }
    if (temPerfil) continue;
    fila.push(m);
  }

  fila.sort((a, b) => (a.nome || a.fone).localeCompare(b.nome || b.fone, "pt-BR"));
  return fila;
}

const TEMPLATES = [
  (saudacao, exemplo, notaTipo) =>
    `${saudacao} Aqui é da moderação do Club Casalzaum 🥂\n\n` +
    `A gente tá organizando os perfis da comunidade e o seu ainda não foi criado. É rapidinho, 1 mensagem só — pode mandar no grupo ou aqui mesmo no PV:\n\n` +
    `${exemplo}${notaTipo}\n\n` +
    `É só copiar, conferir os dados e enviar. Qualquer dúvida me chama aqui 😊`,
  (saudacao, exemplo, notaTipo) =>
    `${saudacao} Passando pra te ajudar a criar seu perfil no Club 📝\n\n` +
    `Copia o exemplo abaixo, ajusta o que precisar e manda no grupo ou aqui mesmo no PV:\n\n` +
    `${exemplo}${notaTipo}\n\n` +
    `Pronto! Aí todo mundo sabe quem é quem e respeita seu PV. Travou em alguma parte? Me fala aqui 😉`,
  (saudacao, exemplo, notaTipo) =>
    `${saudacao} Sou da moderação do Club Casalzaum.\n\n` +
    `Falta só seu perfil pra ficar completo na comunidade. Leva menos de 1 minuto:\n\n` +
    `${exemplo}${notaTipo}\n\n` +
    `Copia, troca o que precisar e envia no grupo ou aqui mesmo no PV. Se precisar de ajuda, tô por aqui!`,
];

function montarMensagem(alvo, templateIdx) {
  const primeiro = primeiroNome(alvo.nome);
  const saudacao = primeiro ? `Oi, ${primeiro}!` : "Oi!";
  const nomeExemplo = alvo.nome && alvo.nome.length <= 25 ? alvo.nome : (primeiro || "Seu Nome");
  const tipo = alvo.tipo || "Casal/Solteira/Solteiro";
  const exemplo = `!setperfil ${nomeExemplo}, ${tipo}, Salvador/BA, PV com permissão`;
  const notaTipo = alvo.tipo ? "" : "\n\n(No exemplo, troca Casal/Solteira/Solteiro pelo seu tipo 😉)";
  const notaCasal = alvo.tipo === "Casal"
    ? "\n\n💑 *É casal?* Se seu par também tá no grupo, marca ele(a) com @ no final do comando. Se não tá, troca \"Casal\" por \"Casal sem esposa\" ou \"Casal sem marido\" — assim a gente sabe quem é seu par e se ele(a) tá no grupo."
    : "";
  return TEMPLATES[templateIdx % TEMPLATES.length](saudacao, exemplo, notaTipo + notaCasal);
}

async function avisarDono(socket, texto) {
  if (!OWNER_LID) return;
  try {
    await socket.sendMessage(OWNER_LID, { text: texto });
  } catch (_) {}
}

async function processarConvites() {
  const liveSocket = getActiveSocket() || activeSocket;
  if (!liveSocket?.user) return;

  const state = loadState();
  if (state.done) return;

  const br = getNowBR();
  if (!isHorarioPermitidoBR(br)) return;
  if (br.nowMs < state.nextSendAt || br.nowMs < state.pausedUntil) return;

  const fila = montarFila(state);
  if (!fila.length) {
    state.done = true;
    saveState(state);
    const total = Object.keys(state.sent).length;
    infoLog(`[ConvitePerfil] Fila concluída: ${total} membros chamados no PV.`);
    await avisarDono(
      liveSocket,
      `✅ *Convite de perfil concluído!*\nChamei ${total} membros no PV pedindo pra criar o perfil com !setperfil. Quem criar sai da fila automaticamente nas próximas rodadas.`
    );
    return;
  }

  const alvo = fila[0];

  // Confere ao vivo se a pessoa AINDA esta em algum grupo oficial
  // (o registro local pode estar desatualizado de quem ja saiu)
  try {
    const ainda = await pessoaAindaEmGrupoOficial(liveSocket, [alvo.fone]);
    if (!ainda) {
      state.sent[alvo.fone] = { at: br.nowMs, nome: "(saiu da comunidade, pulado)" };
      saveState(state);
      infoLog(`[ConvitePerfil] ${alvo.fone} nao esta mais em grupo oficial, convite pulado.`);
      return;
    }
  } catch (err) {
    warningLog(`[ConvitePerfil] Nao consegui conferir permanencia de ${alvo.fone}: ${err.message}. Adiando.`);
    state.nextSendAt = br.nowMs + MIN_GAP_MS;
    saveState(state);
    return;
  }

  const texto = montarMensagem(alvo, state.templateIdx);
  const destino = `${alvo.fone}@s.whatsapp.net`;

  try {
    await liveSocket.sendMessage(destino, { text: texto });
    // Foto do tutorial logo em seguida (reforço visual; o texto continua copiável)
    try {
      const imgPath = path.resolve(__dirname, "../../assets/tutorial-perfil.png");
      if (fs.existsSync(imgPath)) {
        await liveSocket.sendMessage(destino, {
          image: fs.readFileSync(imgPath),
          caption: "📝 Tutorial rapidinho pra criar seu perfil 👆",
        });
        infoLog(`[ConvitePerfil] Tutorial (foto) enviado para ${alvo.nome || alvo.fone}.`);
      }
    } catch (imgErr) {
      warningLog(`[ConvitePerfil] Falha ao enviar tutorial para ${alvo.fone}: ${imgErr.message}`);
    }
    state.sent[alvo.fone] = { at: br.nowMs, nome: alvo.nome || "" };
    state.templateIdx += 1;
    state.failures = 0;
    const gap = MIN_GAP_MS + Math.floor(Math.random() * (MAX_GAP_MS - MIN_GAP_MS));
    state.nextSendAt = br.nowMs + gap;
    saveState(state);
    // Mantém o dedupe do comando !chamar-perfil-pv sincronizado (não convida 2x)
    try {
      const sentFile = path.resolve(__dirname, "../../database/perfil-pv-enviados.json");
      const sentMap = loadJson(sentFile, {});
      sentMap[alvo.fone] = new Date(br.nowMs).toISOString();
      fs.writeFileSync(sentFile, JSON.stringify(sentMap, null, 2));
    } catch (_) {}
    infoLog(
      `[ConvitePerfil] Convite enviado para ${alvo.nome || alvo.fone} (${Object.keys(state.sent).length} enviados, ${fila.length - 1} na fila). Próximo em ~${Math.round(gap / 60000)} min.`
    );
  } catch (err) {
    state.failures += 1;
    warningLog(`[ConvitePerfil] Falha ao enviar para ${alvo.fone}: ${err.message} (falha ${state.failures}/${MAX_FALHAS_SEGUIDAS})`);
    if (state.failures >= MAX_FALHAS_SEGUIDAS) {
      state.failures = 0;
      state.pausedUntil = br.nowMs + PAUSA_FALHA_MS;
      state.nextSendAt = state.pausedUntil;
      saveState(state);
      await avisarDono(
        liveSocket,
        `⚠️ *Convite de perfil pausado por 1h*\nO bot falhou ${MAX_FALHAS_SEGUIDAS}x seguidas ao enviar PV (último erro: ${err.message}). Pausou pra proteger o número e retoma sozinho depois.`
      );
    } else {
      state.nextSendAt = br.nowMs + MIN_GAP_MS;
      saveState(state);
    }
  }
}

export function iniciarConvitePerfil(socket) {
  activeSocket = socket;
  if (intervalHandle) return;

  intervalHandle = setInterval(() => {
    processarConvites().catch((err) => {
      errorLog(`[ConvitePerfil] Erro no ciclo automático: ${err.message}`);
    });
  }, CHECK_INTERVAL_MS);

  if (typeof intervalHandle.unref === "function") {
    intervalHandle.unref();
  }
  infoLog("[ConvitePerfil] Convite de perfil ativado (intervalo 2-3 min, janela 07h-21h30, só quem não tem perfil).");
}
