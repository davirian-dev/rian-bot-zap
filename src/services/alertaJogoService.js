// Alerta de jogo do time (opt-in): cadastro persistido em
// database/alerta-jogo.json. Só quem cadastrou recebe, no PV, com teto
// diário e claim em disco antes de cada envio (restart não duplica).
import fs from "node:fs";
import path from "node:path";
import { DATABASE_DIR } from "../config.js";

export const TETO_ALERTAS_DIA = 8;
export const MAX_ERROS_ALERTA = 3;

function getDbPath(customDbPath) {
  return customDbPath || path.join(DATABASE_DIR, "alerta-jogo.json");
}

function readDb(customDbPath) {
  try {
    return JSON.parse(fs.readFileSync(getDbPath(customDbPath), "utf-8")) || {};
  } catch {
    return {};
  }
}

function writeDb(data, customDbPath) {
  const filePath = getDbPath(customDbPath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

function hojeBR() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

// userId = dígitos do usuário (LID ou telefone, como o bot identifica).
export function cadastrarAlerta(userId, dados, customDbPath) {
  const db = readDb(customDbPath);
  db.users = db.users || {};
  const anterior = db.users[userId];
  db.users[userId] = {
    userId,
    userJid: dados.userJid,
    nome: dados.nome || anterior?.nome || "",
    time: dados.time,
    teamId: dados.teamId || null,
    slug: dados.slug || null,
    liga: dados.liga || "",
    origemJid: dados.origemJid || anterior?.origemJid || null,
    proximoJogo: dados.proximoJogo || null,
    ativo: true,
    erros: 0,
    claims: anterior?.claims || {},
    envios: anterior?.envios || {},
    ultimoPlacar: anterior?.ultimoPlacar || {},
    pendenteFim: null,
    criadoEm: anterior?.criadoEm || Date.now(),
    atualizadoEm: Date.now(),
  };
  writeDb(db, customDbPath);
  return db.users[userId];
}

export function obterAlerta(userId, customDbPath) {
  const db = readDb(customDbPath);
  return db.users?.[userId] || null;
}

export function removerAlerta(userId, customDbPath) {
  const db = readDb(customDbPath);
  if (!db.users?.[userId]) return false;
  delete db.users[userId];
  writeDb(db, customDbPath);
  return true;
}

export function listarAlertasAtivos(customDbPath) {
  const db = readDb(customDbPath);
  return Object.values(db.users || {}).filter((u) => u.ativo);
}

function atualizar(userId, fn, customDbPath) {
  const db = readDb(customDbPath);
  const user = db.users?.[userId];
  if (!user) return null;
  fn(user);
  user.atualizadoEm = Date.now();
  writeDb(db, customDbPath);
  return user;
}

export function atualizarProximoJogo(userId, proximoJogo, customDbPath) {
  return atualizar(userId, (u) => {
    u.proximoJogo = proximoJogo;
    u.ultimoRefresh = Date.now();
  }, customDbPath);
}

export function marcarRefreshAlerta(userId, customDbPath) {
  return atualizar(userId, (u) => {
    u.ultimoRefresh = Date.now();
  }, customDbPath);
}

// Reivindica o envio em disco ANTES de mandar e aplica o teto diário.
// Retorna false se já enviado/reivindicado ou teto do dia atingido.
export function reivindicarEnvioAlerta(userId, chave, customDbPath) {
  const db = readDb(customDbPath);
  const user = db.users?.[userId];
  if (!user || !user.ativo) return false;
  user.claims = user.claims || {};
  user.envios = user.envios || {};
  if (user.claims[chave]) return false;
  const hoje = hojeBR();
  if ((user.envios[hoje] || 0) >= TETO_ALERTAS_DIA) return false;
  user.claims[chave] = { claimedAt: new Date().toISOString() };
  user.envios[hoje] = (user.envios[hoje] || 0) + 1;
  // Poda claims/envios velhos pra database não crescer sem fim.
  const corte = Date.now() - 30 * 24 * 60 * 60 * 1000;
  for (const [k, v] of Object.entries(user.claims)) {
    if (new Date(v.claimedAt).getTime() < corte) delete user.claims[k];
  }
  for (const dia of Object.keys(user.envios)) {
    if (dia < hoje) delete user.envios[dia];
  }
  writeDb(db, customDbPath);
  return true;
}

export function registrarPlacarAlerta(userId, eventId, totalGols, customDbPath) {
  return atualizar(userId, (u) => {
    u.ultimoPlacar = u.ultimoPlacar || {};
    u.ultimoPlacar[eventId] = totalGols;
  }, customDbPath);
}

export function definirPendenteFim(userId, pendente, customDbPath) {
  return atualizar(userId, (u) => {
    u.pendenteFim = pendente;
  }, customDbPath);
}

export function registrarSucessoAlerta(userId, customDbPath) {
  return atualizar(userId, (u) => {
    u.erros = 0;
  }, customDbPath);
}

// Erro repetido (bloqueio, número inválido...) desativa o cadastro.
export function registrarErroAlerta(userId, customDbPath) {
  return atualizar(userId, (u) => {
    u.erros = (u.erros || 0) + 1;
    if (u.erros >= MAX_ERROS_ALERTA) {
      u.ativo = false;
      u.motivoDesativacao = "erros repetidos ao enviar";
    }
  }, customDbPath);
}

export function desativarAlerta(userId, motivo, customDbPath) {
  return atualizar(userId, (u) => {
    u.ativo = false;
    u.motivoDesativacao = motivo;
  }, customDbPath);
}
