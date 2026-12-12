import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OWNER_LID } from "../config.js";
import { infoLog, warningLog } from "../utils/logger.js";
import { aniversariantesHoje } from "./aniversarioService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB = path.resolve(__dirname, "../../database");
const STATE_FILE = path.join(DB, "relatorio-semanal-state.json");

function lerJson(nome, padrao) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DB, nome), "utf-8"));
  } catch (_) {
    return padrao;
  }
}

function agoraBR() {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
}

export function montarRelatorioSemanal() {
  const perfis = lerJson("perfis-criadores.json", {});
  const atividade = lerJson("atividade-membros.json", {});
  const contatos = lerJson("contatos-grupos.json", []);

  const fichas = Object.values(perfis);
  const casais = fichas.filter((f) => /casal|trisal/i.test(f.categoria || "")).length;
  const solteiras = fichas.filter((f) => /solteira/i.test(f.categoria || "")).length;
  const solteiros = fichas.filter((f) => /solteiro/i.test(f.categoria || "")).length;

  const membros = new Set(
    contatos
      .filter((r) => !/portaria|administradores/i.test(r.grupoNome || ""))
      .map((r) => r.fone)
      .filter(Boolean)
  ).size;

  // atividade da semana (chaves por semana no tracker)
  const semanaAtual = Object.values(atividade).map((r) => r.semanaAtual).filter(Boolean).sort().pop();
  const registros = Object.values(atividade).filter((r) => r.semanaAtual === semanaAtual);
  const totalSemana = registros.reduce((s, r) => s + (r.mensagensSemana || 0), 0);
  const ativosSemana = registros.filter((r) => (r.mensagensSemana || 0) > 0).length;

  const hoje = agoraBR();
  const praiou = new Date(2026, 11, 20);
  const diasPraiou = Math.ceil((praiou - hoje) / 86400000);

  const aniv = aniversariantesHoje ? aniversariantesHoje() : [];

  const linhas = [
    "📊 *RELATÓRIO SEMANAL — CLUB CASALZAUM*",
    "",
    `👥 Membros na comunidade: *${membros}*`,
    `✨ Fichas cadastradas: *${fichas.length}* (${casais} casais, ${solteiras} solteiras, ${solteiros} solteiros)`,
    `💬 Mensagens na semana: *${totalSemana}* de *${ativosSemana}* membros ativos`,
  ];
  if (diasPraiou > 0) linhas.push(`🏖️ Praiou em Itapuã: faltam *${diasPraiou} dia(s)* (20/12)`);
  if (Array.isArray(aniv) && aniv.length) {
    linhas.push(`🎂 Aniversariante(s) de hoje: *${aniv.map((a) => a.nomeArtistico || a.nome || a).join(", ")}*`);
  }
  linhas.push("", "Boa semana, Davi! 🥂");
  return linhas.join("\n");
}

let timer = null;
export function iniciarRelatorioSemanal(socket) {
  if (timer) clearInterval(timer);
  const checar = async () => {
    try {
      const agora = agoraBR();
      const ehSegunda = agora.getDay() === 1;
      const hora = agora.getHours() + agora.getMinutes() / 60;
      if (!ehSegunda || hora < 9 || hora > 12) return;
      const hojeKey = agora.toISOString().slice(0, 10);
      const state = lerJson("relatorio-semanal-state.json", {});
      if (state.ultimoEnvio === hojeKey) return;
      await socket.sendMessage(OWNER_LID, { text: montarRelatorioSemanal() });
      fs.writeFileSync(STATE_FILE, JSON.stringify({ ultimoEnvio: hojeKey }, null, 2));
      infoLog("[RelatorioSemanal] enviado para o owner");
    } catch (err) {
      warningLog(`[RelatorioSemanal] falha: ${err.message}`);
    }
  };
  timer = setInterval(checar, 10 * 60 * 1000);
  checar();
}
