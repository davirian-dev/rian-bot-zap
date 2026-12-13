import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerContatosGrupos } from "./groupMembersSaver.js";
import { loadCreatorProfiles } from "./creatorProfiles.js";
import { onlyNumbers } from "../utils/index.js";
import { infoLog } from "../utils/logger.js";

/**
 * Conta quantas vezes cada membro apareceu/citado no Jornal do Club
 * (posts "Club Casalzaum News" / "Jornal do Club" nos grupos e edições
 * do site). Contagem por @menção e por nome/apelido citado no texto —
 * apelido só conta se for único entre os membros (evita falso positivo).
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.resolve(__dirname, "../../database/jornal-aparicoes.json");

const ALIAS_GENERICOS = new Set([
  "casal", "casais", "solteira", "solteiro", "solteiras", "solteiros",
  "membro", "cliente", "casalzaum", "club", "grupo", "geral", "amor",
  "linda", "lindo", "gata", "gato", "vida", "preta", "preto", "negra",
  "negro", "branca", "branco", "morena", "moreno", "loira", "loiro",
]);

function loadDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
    }
  } catch (_) {}
  return { counts: {}, edicoes: [] };
}

function saveDb(db) {
  try {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  } catch (_) {}
}

function norm(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function ehPostJornal(texto) {
  const t = norm(texto);
  // Cartao !perfil cita o Jornal, mas nao e edicao
  if (t.includes("perfil & atividade") || t.includes("no jornal do club: apareceu")) return false;
  return (
    t.includes("club casalzaum news") ||
    t.includes("jornal do club") ||
    t.includes("jornal do casalzaum")
  );
}

/** Mapa apelido -> pessoa (canônico), unindo telefone e LID da mesma pessoa */
function montarMapaApelidos() {
  const parent = new Map();
  const find = (x) => {
    if (!parent.has(x)) parent.set(x, x);
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root);
    while (parent.get(x) !== root) {
      const next = parent.get(x);
      parent.set(x, root);
      x = next;
    }
    return root;
  };
  const union = (a, b) => {
    if (a && b) parent.set(find(a), find(b));
  };

  const pessoas = []; // { digits: [...], nomes: [...] }
  try {
    for (const c of lerContatosGrupos()) {
      const fone = onlyNumbers(c?.fone || "");
      const jidD = onlyNumbers(c?.jid || "");
      union(fone, jidD);
      const nome = String(c?.nome || "").trim();
      if (nome && !/^(membro|cliente)\b.*\(\d+\)$/i.test(nome)) {
        pessoas.push({ digits: [fone, jidD].filter(Boolean), nomes: [nome] });
      }
    }
  } catch (_) {}
  try {
    for (const [k, p] of Object.entries(loadCreatorProfiles())) {
      const key = onlyNumbers(k);
      const jidD = onlyNumbers(p?.jid || "");
      union(key, jidD);
      const nome = String(p?.nomeArtistico || "").trim();
      if (nome && !/^seu nome$/i.test(nome)) {
        pessoas.push({ digits: [key, jidD].filter(Boolean), nomes: [nome] });
      }
    }
  } catch (_) {}

  const aliasParaPessoas = new Map(); // alias -> Set(canônico)
  const nomePorCanonico = new Map();
  const registrarAlias = (alias, canonico, nomeCompleto) => {
    const a = norm(alias);
    if (a.length < 4 || ALIAS_GENERICOS.has(a)) return;
    if (!aliasParaPessoas.has(a)) aliasParaPessoas.set(a, new Set());
    aliasParaPessoas.get(a).add(canonico);
    if (!nomePorCanonico.has(canonico)) nomePorCanonico.set(canonico, nomeCompleto);
  };

  for (const pessoa of pessoas) {
    if (!pessoa.digits.length) continue;
    const canonico = find(pessoa.digits[0]);
    for (const nome of pessoa.nomes) {
      registrarAlias(nome, canonico, nome);
      // Partes do nome do casal: "Ricardo e Adriana" -> Ricardo, Adriana
      for (const parte of nome.split(/\s+(?:e|&)\s+/i)) {
        registrarAlias(parte, canonico, nome);
        // Primeiro nome/apelido: "Galeguin Solteiro" -> Galeguin
        registrarAlias(parte.split(/\s+/)[0], canonico, nome);
      }
    }
  }

  return { find, aliasParaPessoas, nomePorCanonico };
}

export function registrarAparicoesJornal({ texto, mentions = [], msgId = "" }) {
  const db = loadDb();
  if (msgId && db.edicoes.some((e) => e.msgId === msgId)) return 0;

  const hoje = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const { find, aliasParaPessoas, nomePorCanonico } = montarMapaApelidos();
  const achados = new Map(); // canônico -> nome

  for (const jid of mentions) {
    const d = onlyNumbers(jid || "");
    if (d) achados.set(find(d), nomePorCanonico.get(find(d)) || "");
  }

  const textoNorm = " " + norm(texto).replace(/[^a-z0-9]+/g, " ") + " ";
  for (const [alias, pessoasSet] of aliasParaPessoas) {
    if (pessoasSet.size !== 1) continue; // apelido ambíguo não conta
    const aliasNorm = " " + alias.replace(/[^a-z0-9]+/g, " ").trim() + " ";
    if (aliasNorm.trim().length < 4) continue;
    if (textoNorm.includes(aliasNorm)) {
      const canonico = [...pessoasSet][0];
      if (!achados.has(canonico)) {
        achados.set(canonico, nomePorCanonico.get(canonico) || "");
      }
    }
  }

  if (!achados.size) return 0;

  for (const [canonico, nome] of achados) {
    const atual = db.counts[canonico] || { nome: nome || "", vezes: 0, ultimaData: null };
    atual.vezes += 1;
    atual.ultimaData = hoje;
    if (nome) atual.nome = nome;
    db.counts[canonico] = atual;
  }
  db.edicoes.push({ date: hoje, msgId, citados: achados.size });
  db.edicoes = db.edicoes.slice(-200);
  saveDb(db);
  infoLog(`[Jornal] Edição registrada: ${achados.size} membro(s) citado(s).`);
  return achados.size;
}

export function getAparicoesJornal(digitsList = []) {
  const db = loadDb();
  const { find } = montarMapaApelidos();
  const canonicos = new Set(digitsList.filter(Boolean).map((d) => find(d)));
  let vezes = 0;
  let ultimaData = null;
  for (const canonico of canonicos) {
    const c = db.counts[canonico];
    if (c) {
      vezes = Math.max(vezes, c.vezes || 0); // mesma pessoa, varios ids: nao somar
      if (c.ultimaData && (!ultimaData || c.ultimaData > ultimaData)) {
        ultimaData = c.ultimaData;
      }
    }
  }
  return { vezes, ultimaData };
}
