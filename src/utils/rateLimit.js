/**
 * Limite de uso de comandos: protege cota de API e evita rajada/spam,
 * sem travar conversa normal nem moderação.
 *
 * Camadas:
 * 1. Cooldown curto por pessoa entre comandos quaisquer (padrão 3s).
 * 2. Categoria "consulta" (API externa sem chave/apertada não): teto/min e /dia.
 * 3. Categoria "apertada" (VirusTotal, API-Football): teto duro por pessoa
 *    + teto global do bot no dia, pra cota compartilhada não acabar cedo.
 * IA/download já têm cooldown próprio mais duro em commandCooldown.js.
 *
 * Dono nunca é limitado (verificado no dispatch). Admin tem folga maior,
 * mas respeita o teto global. Moderação/segurança nunca é bloqueada.
 * Configuração do dono persiste em database/limites-config.json (!limites).
 */
import fs from "node:fs";
import path from "node:path";

const CONFIG_PATH = path.join(process.cwd(), "database", "limites-config.json");

export const LIMITES_PADRAO = {
  ativo: true,
  geralCooldownSeg: 3,
  consultaMin: 10,
  consultaDia: 100,
  apertadaMin: 2,
  apertadaDia: 20,
  gruposDesligados: [],
};

// Cotas globais reais: VirusTotal 500/dia (margem p/ 450), API-Football 100/dia (90).
const GLOBAL_DIA = { virustotal: 450, apifootball: 90 };

const CONSULTA = new Set([
  "anime","manga","dorama","kdrama","gimage","imagem","googlesearch","google",
  "aptoide","aptoidelink","apk","uptodown","apkmirror","apkpure","fdroid",
  "steam","promojogo","promogame","ofertagame","epicgratis","epic","jogogratis",
  "jogosgratis","promogamer","aovivo","tabela","jogoshoje","artilharia","goleadores",
  "brasileirao","partidas","ondepassa","ultimosjogos","ultimosresultados",
  "cnpj","cep","ddd","github","rota","feriados","pagespeed","ssl","dominio",
  "status","clima","tempo","cotacao","dolar","dolarhoje","pokemon","minecraft",
  "fortnite","lojafortnite","jogo","live","noticias","operadora","ocr","achadinhos",
]);

const APERTADA = new Map([
  ["checarlink", "virustotal"],
  ["linkseguro", "virustotal"],
  ["proximojogo", "apifootball"],
  ["proximapartida", "apifootball"],
]);

// Nunca bloquear: moderação/segurança e o próprio controle de limites.
const LIVRES = new Set([
  "ban","unban","mute","unmute","delete","apagar","limparchat","warn","advertir",
  "antilink","antispam","antiflood","antifake","banghost","checkativo","limites",
  "menu","menudono","ping","regras","ajuda","comousar",
]);

let configCache = null;
let configMtime = 0;

export function lerLimites() {
  try {
    const st = fs.statSync(CONFIG_PATH);
    if (configCache && st.mtimeMs === configMtime) return configCache;
    const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
    configCache = { ...LIMITES_PADRAO, ...raw };
    configMtime = st.mtimeMs;
  } catch {
    configCache = { ...LIMITES_PADRAO };
    configMtime = 0;
  }
  return configCache;
}

export function salvarLimites(nova) {
  const cfg = { ...lerLimites(), ...nova };
  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
  configCache = cfg;
  try { configMtime = fs.statSync(CONFIG_PATH).mtimeMs; } catch {}
  return cfg;
}

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const hojeBrt = (agora) =>
  new Date(agora).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

// Estado em memória: janelas curtas não precisam sobreviver a restart;
// o teto global do dia também zera em restart (margem de segurança cobre).
const ultimoComando = new Map(); // user -> ts
const janelasMin = new Map(); // user::cat -> [ts...]
const usoDia = new Map(); // user::cat -> {date,count}
const globalDia = new Map(); // fonte -> {date,count}
const ultimoAviso = new Map(); // user::cat -> ts

export function _resetLimitesTeste() {
  ultimoComando.clear(); janelasMin.clear(); usoDia.clear();
  globalDia.clear(); ultimoAviso.clear();
}

function podar(map, max = 3000) {
  if (map.size <= max) return;
  for (const k of map.keys()) { map.delete(k); if (map.size <= max) break; }
}

/**
 * @returns {{allowed:boolean, avisar?:boolean, mensagem?:string, categoria?:string}}
 */
export function checarLimite({ commandName, userId, remoteJid, isAdminUser = false, type = "member", agora = Date.now() }) {
  const cfg = lerLimites();
  const nome = norm(commandName);
  if (!cfg.ativo || !userId || !nome) return { allowed: true };
  if (type === "admin" || type === "owner" || LIVRES.has(nome)) return { allowed: true };
  if (remoteJid && cfg.gruposDesligados?.includes(remoteJid)) return { allowed: true };

  const folga = isAdminUser ? 3 : 1;
  const categoria = APERTADA.has(nome) ? "apertada" : CONSULTA.has(nome) ? "consulta" : "geral";

  const bloquear = (mensagem, janelaAvisoMs = 60_000) => {
    const chave = `${userId}::${categoria}`;
    const ultimo = ultimoAviso.get(chave) || 0;
    const avisar = agora - ultimo >= janelaAvisoMs;
    if (avisar) ultimoAviso.set(chave, agora);
    return { allowed: false, avisar, mensagem, categoria };
  };

  // Teto global da cota compartilhada (vale até pra admin).
  if (categoria === "apertada") {
    const fonte = APERTADA.get(nome);
    const teto = GLOBAL_DIA[fonte];
    const hoje = hojeBrt(agora);
    const g = globalDia.get(fonte);
    const usados = g && g.date === hoje ? g.count : 0;
    if (usados >= teto) {
      return bloquear("🌙 A cota de hoje dessa consulta acabou por aqui. Volta amanhã que libera de novo!", 30 * 60_000);
    }
  }

  // Cooldown geral entre comandos.
  const cooldownMs = (cfg.geralCooldownSeg * 1000) / (isAdminUser ? 3 : 1);
  const ultimo = ultimoComando.get(userId) || 0;
  if (agora - ultimo < cooldownMs) {
    const seg = Math.ceil((cooldownMs - (agora - ultimo)) / 1000);
    return bloquear(`⏳ Calma aí: espera *${seg}s* entre comandos pra não travar o bot.`, 30_000);
  }

  // Tetos por categoria (minuto + dia).
  if (categoria !== "geral") {
    const tetoMin = (categoria === "apertada" ? cfg.apertadaMin : cfg.consultaMin) * (categoria === "apertada" && isAdminUser ? 2 : folga);
    const tetoDia = (categoria === "apertada" ? cfg.apertadaDia : cfg.consultaDia) * folga;
    const chave = `${userId}::${categoria}`;

    const janela = (janelasMin.get(chave) || []).filter((t) => agora - t < 60_000);
    if (janela.length >= tetoMin) {
      const seg = Math.max(1, Math.ceil((60_000 - (agora - janela[0])) / 1000));
      janelasMin.set(chave, janela);
      return bloquear(`⏳ Limite de consultas atingido. Tenta de novo em *${seg}s*.`, 60_000);
    }

    const hoje = hojeBrt(agora);
    const d = usoDia.get(chave);
    const usadosDia = d && d.date === hoje ? d.count : 0;
    if (usadosDia >= tetoDia) {
      return bloquear(`🌙 Tu já usaste tuas *${tetoDia} consultas* de hoje. Amanhã libera de novo!`, 30 * 60_000);
    }

    janela.push(agora);
    janelasMin.set(chave, janela);
    usoDia.set(chave, { date: hoje, count: usadosDia + 1 });

    if (categoria === "apertada") {
      const fonte = APERTADA.get(nome);
      const g = globalDia.get(fonte);
      const usados = g && g.date === hoje ? g.count : 0;
      globalDia.set(fonte, { date: hoje, count: usados + 1 });
    }
  }

  ultimoComando.set(userId, agora);
  podar(ultimoComando); podar(janelasMin); podar(usoDia); podar(ultimoAviso);
  return { allowed: true, categoria };
}

export function statusLimites() {
  const cfg = lerLimites();
  const hoje = hojeBrt(Date.now());
  const global = Object.entries(GLOBAL_DIA).map(([fonte, teto]) => {
    const g = globalDia.get(fonte);
    const usados = g && g.date === hoje ? g.count : 0;
    return `${fonte}: ${usados}/${teto} hoje`;
  });
  return { cfg, global };
}
