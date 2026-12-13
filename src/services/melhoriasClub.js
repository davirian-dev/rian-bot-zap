import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OWNER_LID } from "../config.js";
import { infoLog, warningLog } from "../utils/logger.js";
import { aniversariantesHoje } from "./aniversarioService.js";
import { montarRelatorioSemanal } from "./relatorioSemanal.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB = path.resolve(__dirname, "../../database");
const STATE = path.join(DB, "melhorias-club-state.json");

function ler(nome, padrao) {
  try { return JSON.parse(fs.readFileSync(path.join(DB, nome), "utf-8")); } catch (_) { return padrao; }
}
function salvarState(s) { fs.writeFileSync(STATE, JSON.stringify(s, null, 2)); }
function agoraBR() {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
}
function hojeKey() { return agoraBR().toISOString().slice(0, 10); }
function geralJid() {
  const c = ler("contatos-grupos.json", []);
  const r = c.find((x) => /geral/i.test(x.grupoNome || "") && x.grupoId);
  return r?.grupoId || process.env.GERAL_JID || "";
}

async function aniversario(socket, state) {
  const aniv = aniversariantesHoje();
  if (!aniv.length || state.aniversario === hojeKey()) return;
  const jid = geralJid(); if (!jid) return;
  const nomes = aniv.map((a) => `*${a.nomeArtistico}*`).join(", ");
  await socket.sendMessage(jid, {
    text: `🎂 *ANIVERSARIANTE DO DIA!* 🎉\n\nHoje é dia de ${nomes}! Parabéns, muita saúde, amor e rolês bons com a gente 🥂\n\nDeixa seu parabéns aí embaixo 👇`,
  });
  state.aniversario = hojeKey(); salvarState(state);
  infoLog("[Melhorias] aniversariante postado");
}

async function praiou(socket, state) {
  const hoje = agoraBR();
  const alvo = new Date(2026, 11, 20);
  const dias = Math.ceil((alvo - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 86400000);
  if (dias < 0 || dias > 10 || state.praiou === hojeKey()) return;
  const jid = geralJid(); if (!jid) return;
  const texto = dias === 0
    ? "🏖️ *É HOJE! PRAIOU DO CLUB* em Itapuã! Quem confirmou, se organiza e bora 🥂"
    : `🏖️ *PRAIOU DO CLUB* — faltam *${dias} dia(s)*! Domingo 20/12, 14h, Farol de Itapuã. Quem vai? Confirma aí 👇`;
  await socket.sendMessage(jid, { text: texto });
  state.praiou = hojeKey(); salvarState(state);
  infoLog("[Melhorias] contagem Praiou postada");
}

async function rankingERelatorio(socket, state) {
  const agora = agoraBR();
  if (agora.getDay() !== 1 || state.ranking === hojeKey()) return;
  const atividade = ler("atividade-membros.json", {});
  const semanaAtual = Object.values(atividade).map((r) => r.semanaAtual).filter(Boolean).sort().pop();
  const top = Object.values(atividade)
    .filter((r) => r.semanaAtual === semanaAtual && (r.mensagensSemana || 0) > 0 && !/casalzaumofc/i.test(r.nome || ""))
    .sort((a, b) => b.mensagensSemana - a.mensagensSemana)
    .slice(0, 3);
  const jid = geralJid();
  if (jid && top.length) {
    const medalhas = ["🥇", "🥈", "🥉"];
    await socket.sendMessage(jid, {
      text: `🏆 *TOP 3 DA SEMANA — CLUB CASALZAUM*\n\n${top.map((r, i) => `${medalhas[i]} *${r.nome || "Membro"}* — ${r.mensagensSemana} mensagens`).join("\n")}\n\nParabéns aos mais ativos! Semana que vem tem mais 🥂`,
    });
  }
  await socket.sendMessage(OWNER_LID, { text: montarRelatorioSemanal() });
  state.ranking = hojeKey(); salvarState(state);
  infoLog("[Melhorias] ranking + relatorio enviados");
}

// Fila de PVs: reativacao de inativos + completar ficha "Membro (numero)"
// Max 5/dia, um a cada 2-3 min, janela 09h-21h.
async function filaPV(socket, state) {
  const agora = agoraBR();
  const hora = agora.getHours();
  if (hora < 9 || hora >= 21) return;
  state.pv = state.pv || { enviados: {}, dia: "", contagemDia: 0, proximoEm: 0 };
  if (state.pv.dia !== hojeKey()) { state.pv.dia = hojeKey(); state.pv.contagemDia = 0; }
  if (state.pv.contagemDia >= 5 || Date.now() < state.pv.proximoEm) return;

  const perfis = ler("perfis-criadores.json", {});
  const contatos = ler("contatos-grupos.json", []);
  const atividade = ler("atividade-membros.json", {});

  // 1) fichas genericas primeiro
  for (const [k, v] of Object.entries(perfis)) {
    if (!/^Membro \(/.test(v.nomeArtistico || "")) continue;
    if (state.pv.enviados[`ficha:${k}`]) continue;
    await socket.sendMessage(`${k}@lid`, {
      text: "Oi! Aqui é da moderação do Club Casalzaum 🥂 Sua ficha tá cadastrada sem nome (\"Membro\"). Me manda seu nome de casal/solteiro(a) que eu atualizo rapidinho — ou manda aqui: !setperfil Seu Nome, Casal, Salvador/BA, PV com permissão 😊",
    });
    state.pv.enviados[`ficha:${k}`] = hojeKey();
    state.pv.contagemDia++; state.pv.proximoEm = Date.now() + (120 + Math.random() * 60) * 1000;
    salvarState(state);
    infoLog("[Melhorias] PV completar ficha enviado");
    return;
  }

  // 2) inativos 15+ dias (nome -> telefone via contatos)
  const fonePorNome = new Map();
  for (const r of contatos) {
    if (r.nome && r.fone && !/portaria|administradores/i.test(r.grupoNome || "")) fonePorNome.set(r.nome, r.fone);
  }
  const limite = Date.now() - 15 * 86400000;
  for (const r of Object.values(atividade)) {
    if (!r.nome || /casalzaumofc/i.test(r.nome)) continue;
    if (!r.ultimaMensagem || new Date(r.ultimaMensagem).getTime() > limite) continue;
    const fone = fonePorNome.get(r.nome);
    if (!fone || state.pv.enviados[`inativo:${fone}`]) continue;
    await socket.sendMessage(`${fone}@s.whatsapp.net`, {
      text: `Oi, ${r.nome}! Aqui é da moderação do Club Casalzaum 🥂 Faz um tempinho que você não aparece nos grupos — tá tudo bem? Domingo 20/12 tem Praiou em Itapuã e o Jornal do Club sai toda noite no site. Aparece lá pra matar a saudade 😊`,
    });
    state.pv.enviados[`inativo:${fone}`] = hojeKey();
    state.pv.contagemDia++; state.pv.proximoEm = Date.now() + (120 + Math.random() * 60) * 1000;
    salvarState(state);
    infoLog("[Melhorias] PV reativacao enviado");
    return;
  }
}


async function aniversarioCasa(socket, state) {
  const hora = agoraBR().getHours();
  if (hora < 9 || hora >= 12 || state.aniversarioCasa === hojeKey()) return;
  const contatos = ler("contatos-grupos.json", []);
  const hoje = agoraBR();
  const nomes = new Set();
  for (const r of contatos) {
    const m = String(r.dataRegistro || "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (!m || !r.nome || /^membro/i.test(r.nome)) continue;
    const entrada = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    const dias = Math.floor((hoje - entrada) / 86400000);
    if ([30, 90, 180, 365].includes(dias)) nomes.add(`${r.nome} (${dias >= 365 ? "1 ano" : dias + " dias"})`);
  }
  if (!nomes.size) { state.aniversarioCasa = hojeKey(); salvarState(state); return; }
  const jid = geralJid(); if (!jid) return;
  await socket.sendMessage(jid, {
    text: `🎉 *ANIVERSÁRIO DE CASA!*\n\nHoje completa tempo de Club: *${[...nomes].join(", ")}* 🥂\n\nObrigado por fazer parte da família Casalzaum!`,
  });
  state.aniversarioCasa = hojeKey(); salvarState(state);
}

async function enquetePraiou(socket, state) {
  const hoje = agoraBR();
  const vespera = hoje.getFullYear() === 2026 && hoje.getMonth() === 11 && hoje.getDate() === 19;
  if (!vespera || state.enquetePraiou === hojeKey()) return;
  const hora = hoje.getHours();
  if (hora < 10 || hora >= 20) return;
  const jid = geralJid(); if (!jid) return;
  await socket.sendMessage(jid, {
    poll: {
      name: "🏖️ PRAIOU AMANHÃ (20/12) 14h no Farol de Itapuã — você vai?",
      values: ["Vamos! 🏖️", "Não posso 😢", "Talvez 🤔"],
      selectableCount: 1,
    },
  });
  state.enquetePraiou = hojeKey(); salvarState(state);
}


const DESAFIOS = [
  "📸 Foto do casal no rolê favorito de vocês",
  "✍️ Conto curto: a noite mais inesquecível do casal (sem nomes)",
  "💬 Qual foi o primeiro encontro liberal de vocês? Conta aí",
  "🏖️ Foto de praia/piscina do casal (clima Praiou!)",
  "🍷 Indica um lugar em Salvador pra um date a dois",
  "🎵 Música que é a cara do casal de vocês",
  "🔥 Qual fantasia vocês ainda querem realizar juntos?",
  "👗 Look mais sensual que ela já usou pra você",
];

async function desafioSemanal(socket, state) {
  const agora = agoraBR();
  if (agora.getDay() !== 1 || agora.getHours() < 10 || agora.getHours() >= 12) return;
  if (state.desafio === hojeKey()) return;
  const jid = geralJid(); if (!jid) return;
  const semana = Math.floor(Date.now() / (7 * 86400000));
  const desafio = DESAFIOS[semana % DESAFIOS.length];
  await socket.sendMessage(jid, {
    text: `🎯 *DESAFIO DA SEMANA — CLUB CASALZAUM*\n\n${desafio}\n\nQuem participar ganha destaque no Jornal do Club de domingo! Bora? 🥂`,
  });
  state.desafio = hojeKey(); salvarState(state);
}

async function destaqueMes(socket, state) {
  const agora = agoraBR();
  if (agora.getDate() !== 1 || agora.getHours() < 10 || agora.getHours() >= 12) return;
  if (state.destaqueMes === hojeKey()) return;
  const atividade = ler("atividade-membros.json", {});
  const top = Object.values(atividade)
    .filter((r) => !/casalzaumofc/i.test(r.nome || ""))
    .sort((a, b) => (b.mensagensMes || 0) - (a.mensagensMes || 0))[0];
  const jid = geralJid(); if (!jid || !top) return;
  await socket.sendMessage(jid, {
    text: `🌟 *MEMBRO DESTAQUE DO MÊS* 🌟\n\n*${top.nome}* foi quem mais participou no Club no mês passado, com *${top.mensagensMes} mensagens*!\n\nParabéns e obrigado por manter a casa viva 🥂`,
  });
  state.destaqueMes = hojeKey(); salvarState(state);
}

async function vencedorQuiz(socket, state) {
  const agora = agoraBR();
  if (agora.getDay() !== 1 || agora.getHours() < 10 || agora.getHours() >= 12) return;
  if (state.quiz === hojeKey()) return;
  const quiz = ler("quiz-ranking.json", {});
  const jid = geralJid(); if (!jid) return;
  const grupo = quiz[jid];
  const scores = Object.values(grupo?.scores || {})
    .filter((s) => !/casalzaumofc/i.test(s.name || ""))
    .sort((a, b) => b.points - a.points);
  if (scores.length) {
    await socket.sendMessage(jid, {
      text: `🧠 *VENCEDOR DO QUIZ DA SEMANA*\n\n🏆 *${scores[0].name}* — ${scores[0].points} ponto(s)!\n\nSemana que vem tem mais, quem encara? 🥂`,
    });
  }
  state.quiz = hojeKey(); salvarState(state);
}

let timer = null;
export function iniciarMelhoriasClub(socket) {
  if (timer) clearInterval(timer);
  const checar = async () => {
    try {
      const state = ler("melhorias-club-state.json", {});
      const hora = agoraBR().getHours();
      if (hora >= 9 && hora < 12) {
        await aniversario(socket, state);
        await praiou(socket, state);
        await rankingERelatorio(socket, state);
      }
      await desafioSemanal(socket, state);
      await destaqueMes(socket, state);
      await vencedorQuiz(socket, state);
      await aniversarioCasa(socket, state);
      await enquetePraiou(socket, state);
      await filaPV(socket, state);
    } catch (err) {
      warningLog(`[Melhorias] falha: ${err.message}`);
    }
  };
  timer = setInterval(checar, 60 * 1000);
  checar();
}
