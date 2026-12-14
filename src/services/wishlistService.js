// Wishlist gamer (opt-in): cada pessoa cadastra até 10 jogos e recebe
// aviso no PV quando o preço cair abaixo do registrado ou ficar grátis
// (CheapShark + Epic). Cadastro em database/wishlist.json, claim em
// disco antes de cada envio (restart não duplica, mesmo preço não
// avisa duas vezes), teto diário e desativação após erros repetidos —
// mesmo desenho do alerta de jogo (alertaJogoService).
import fs from "node:fs";
import path from "node:path";
import { DATABASE_DIR } from "../config.js";

export const MAX_JOGOS_WISHLIST = 10;
export const TETO_AVISOS_WISHLIST_DIA = 5;
export const MAX_ERROS_WISHLIST = 3;

function getDbPath(customDbPath) {
  return (
    customDbPath ||
    process.env.WISHLIST_DATABASE_PATH ||
    path.join(DATABASE_DIR, "wishlist.json")
  );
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

export function normalizarTitulo(titulo) {
  return String(titulo || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function garantirUsuario(db, userId, dados = {}) {
  db.users = db.users || {};
  if (!db.users[userId]) {
    db.users[userId] = {
      userId,
      userJid: dados.userJid || `${userId}@s.whatsapp.net`,
      nome: dados.nome || "",
      jogos: [],
      ativo: true,
      erros: 0,
      claims: {},
      envios: {},
      criadoEm: Date.now(),
      atualizadoEm: Date.now(),
    };
  }
  const user = db.users[userId];
  if (dados.userJid) user.userJid = dados.userJid;
  if (dados.nome) user.nome = dados.nome;
  user.jogos = user.jogos || [];
  return user;
}

// Adiciona jogo. Retorna { ok, motivo?, jogo?, total }.
export function adicionarJogoWishlist(userId, dados, jogo, customDbPath) {
  const db = readDb(customDbPath);
  const user = garantirUsuario(db, userId, dados);
  const chave = normalizarTitulo(jogo.titulo);
  if (user.jogos.some((j) => normalizarTitulo(j.titulo) === chave)) {
    return { ok: false, motivo: "duplicado", total: user.jogos.length };
  }
  if (user.jogos.length >= MAX_JOGOS_WISHLIST) {
    return { ok: false, motivo: "teto", total: user.jogos.length };
  }
  const item = {
    titulo: jogo.titulo,
    precoRegistrado: jogo.preco != null ? Number(jogo.preco) : null,
    loja: jogo.loja || null,
    url: jogo.url || null,
    adicionadoEm: Date.now(),
    ultimoAvisoEm: null,
  };
  user.jogos.push(item);
  user.ativo = true;
  user.erros = 0;
  user.atualizadoEm = Date.now();
  writeDb(db, customDbPath);
  return { ok: true, jogo: item, total: user.jogos.length };
}

export function listarWishlist(userId, customDbPath) {
  const db = readDb(customDbPath);
  return db.users?.[userId] || null;
}

// Remove por número (1-based, como na lista) ou por nome (exato ou trecho).
export function removerJogoWishlist(userId, alvo, customDbPath) {
  const db = readDb(customDbPath);
  const user = db.users?.[userId];
  if (!user?.jogos?.length) return null;
  let indice = -1;
  const numero = Number.parseInt(String(alvo).trim(), 10);
  if (/^\d+$/.test(String(alvo).trim()) && numero >= 1 && numero <= user.jogos.length) {
    indice = numero - 1;
  } else {
    const chave = normalizarTitulo(alvo);
    indice = user.jogos.findIndex((j) => normalizarTitulo(j.titulo) === chave);
    if (indice < 0) {
      indice = user.jogos.findIndex((j) => normalizarTitulo(j.titulo).includes(chave));
    }
  }
  if (indice < 0) return null;
  const [removido] = user.jogos.splice(indice, 1);
  user.atualizadoEm = Date.now();
  writeDb(db, customDbPath);
  return removido;
}

export function listarUsuariosWishlist(customDbPath) {
  const db = readDb(customDbPath);
  return Object.values(db.users || {}).filter((u) => u.ativo && u.jogos?.length);
}

// Atualiza o preço registrado (baseline) de um jogo, ex.: após aviso ou
// primeira checagem de jogo cadastrado sem preço.
export function atualizarPrecoRegistrado(userId, titulo, preco, extra = {}, customDbPath) {
  const db = readDb(customDbPath);
  const user = db.users?.[userId];
  const item = user?.jogos?.find(
    (j) => normalizarTitulo(j.titulo) === normalizarTitulo(titulo)
  );
  if (!item) return null;
  item.precoRegistrado = preco != null ? Number(preco) : null;
  if (extra.loja) item.loja = extra.loja;
  if (extra.url) item.url = extra.url;
  if (extra.avisou) item.ultimoAvisoEm = Date.now();
  user.atualizadoEm = Date.now();
  writeDb(db, customDbPath);
  return item;
}

// Reivindica o aviso em disco ANTES de mandar e aplica o teto diário.
// A chave carrega jogo+preço: o mesmo preço nunca avisa duas vezes.
export function reivindicarAvisoWishlist(userId, titulo, preco, customDbPath) {
  const db = readDb(customDbPath);
  const user = db.users?.[userId];
  if (!user || !user.ativo) return false;
  user.claims = user.claims || {};
  user.envios = user.envios || {};
  const chave = `${normalizarTitulo(titulo)}:${Number(preco).toFixed(2)}`;
  if (user.claims[chave]) return false;
  const hoje = hojeBR();
  if ((user.envios[hoje] || 0) >= TETO_AVISOS_WISHLIST_DIA) return false;
  user.claims[chave] = { claimedAt: new Date().toISOString() };
  user.envios[hoje] = (user.envios[hoje] || 0) + 1;
  const corte = Date.now() - 90 * 24 * 60 * 60 * 1000;
  for (const [k, v] of Object.entries(user.claims)) {
    if (new Date(v.claimedAt).getTime() < corte) delete user.claims[k];
  }
  for (const dia of Object.keys(user.envios)) {
    if (dia < hoje) delete user.envios[dia];
  }
  user.atualizadoEm = Date.now();
  writeDb(db, customDbPath);
  return true;
}

export function registrarSucessoWishlist(userId, customDbPath) {
  const db = readDb(customDbPath);
  const user = db.users?.[userId];
  if (!user) return null;
  user.erros = 0;
  user.atualizadoEm = Date.now();
  writeDb(db, customDbPath);
  return user;
}

// Erro repetido (bloqueio, número inválido...) desativa os avisos.
// A pessoa reativa adicionando um jogo de novo (!wishlist add ...).
export function registrarErroWishlist(userId, customDbPath) {
  const db = readDb(customDbPath);
  const user = db.users?.[userId];
  if (!user) return null;
  user.erros = (user.erros || 0) + 1;
  if (user.erros >= MAX_ERROS_WISHLIST) {
    user.ativo = false;
    user.motivoDesativacao = "erros repetidos ao enviar";
  }
  user.atualizadoEm = Date.now();
  writeDb(db, customDbPath);
  return user;
}

// Claim do slot de checagem (data+hora): restart no meio do slot não
// roda a checagem de novo. Retorna true se este processo reivindicou.
export function reivindicarSlotWishlist(slot, customDbPath) {
  const db = readDb(customDbPath);
  db.meta = db.meta || {};
  db.meta.slots = db.meta.slots || {};
  if (db.meta.slots[slot]) return false;
  db.meta.slots[slot] = { claimedAt: new Date().toISOString() };
  const corte = Date.now() - 30 * 24 * 60 * 60 * 1000;
  for (const [k, v] of Object.entries(db.meta.slots)) {
    if (new Date(v.claimedAt).getTime() < corte) delete db.meta.slots[k];
  }
  writeDb(db, customDbPath);
  return true;
}
