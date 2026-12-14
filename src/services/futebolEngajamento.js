// Engajamento de futebol: bolão automático da rodada + alerta de jogo do
// time (opt-in no PV). Seguro por desenho:
// - Bolão auto só roda em grupo onde o admin ligou (!bolao auto 1).
// - Alerta só pra quem cadastrou (!alerta time <nome>), com teto diário,
//   janela de horário respeitosa e desativação se sair do grupo de origem
//   (ou dos grupos oficiais, se cadastrou no PV) ou der erro repetido.
// - Todo anúncio/envio/crédito reivindica o slot em disco ANTES de agir:
//   restart no meio nunca duplica mensagem nem prêmio.
// - ESPN com cache de 2 min (utils/futebol) e polling só na janela do jogo.
import {
  LIGAS,
  dataBRDe,
  getAgendaTimeESPN,
  getProximaRodada,
  getScoreboard,
  normalizarEvento,
} from "../utils/futebol.js";
import { getPrefix } from "../utils/database.js";
import { infoLog, warningLog } from "../utils/logger.js";
import {
  abrirRodadaAuto,
  concluirRodadaAuto,
  listarGruposBolaoAuto,
  placarRodadaAuto,
  pontuarJogoAuto,
  reivindicarAnuncioBolao,
  reivindicarCreditoBolao,
} from "./bolaoService.js";
import {
  atualizarProximoJogo,
  desativarAlerta,
  definirPendenteFim,
  listarAlertasAtivos,
  marcarRefreshAlerta,
  registrarErroAlerta,
  registrarPlacarAlerta,
  registrarSucessoAlerta,
  reivindicarEnvioAlerta,
} from "./alertaJogoService.js";
import { pessoaAindaEmGrupoOficial } from "./groupMembersSaver.js";
import { loadLeveling, saveLeveling } from "./levelingService.js";
import { conta, loadEco, saveEco } from "./economiaClub.js";

const TICK_MS = 5 * 60 * 1000;
const ABRE_ATE_DIAS_ANTES = 4;
const MAX_ENVIOS_ALERTA_TICK = 20;

export function horaBR(agora = new Date()) {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }).format(agora)
  ) % 24;
}

// Janela respeitosa pros alertas no PV: 7h–23h (Brasília).
export function dentroJanelaAlerta(agora = new Date()) {
  const h = horaBR(agora);
  return h >= 7 && h < 23;
}

function formatQuando(iso) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ── Bolão automático ─────────────────────────────────────────────────────

function textoAberturaRodada(rodada, prefixo) {
  const linhas = rodada.jogos.map(
    (j, i) => `${i + 1}. *${j.home}* x *${j.away}* — ${formatQuando(j.date)}`
  );
  return (
    `⚽ *BOLÃO DA RODADA — ${rodada.ligaNome}*\n\n${linhas.join("\n")}\n\n` +
    `Palpite com *${prefixo}bolao <nº do jogo> 2x1* (ex.: *${prefixo}bolao 1 2x1*). ` +
    `Fecha no início de cada jogo.\n` +
    `🎯 Placar exato: *3 pts + 30 XP + 50 moedas* • Resultado certo: *1 pt + 10 XP + 20 moedas*`
  );
}

function creditarPremio(winner) {
  const digits = String(winner.userId).replace(/\D/g, "");
  if (!digits) return;
  const leveling = loadLeveling();
  leveling.users = leveling.users || {};
  const user = leveling.users[digits] || { xp: 0, ultimo: 0, nome: winner.userName };
  user.xp = (user.xp || 0) + winner.xp;
  user.nome = winner.userName || user.nome;
  leveling.users[digits] = user;
  saveLeveling(leveling);

  const eco = loadEco();
  conta(eco, digits).moedas += winner.moedas;
  saveEco(eco);
}

async function tickBolaoGrupo(socket, groupJid, auto) {
  const ligaKey = auto.liga || "brasileirao";
  const liga = LIGAS[ligaKey] || LIGAS.brasileirao;

  // Abrir a próxima rodada (só se o admin ligou e ela está perto).
  if (auto.enabled && !auto.rodada) {
    const proxima = await getProximaRodada(liga.slug).catch(() => null);
    if (proxima?.jogos?.length) {
      const primeiro = new Date(proxima.jogos[0].date).getTime();
      if (primeiro - Date.now() <= ABRE_ATE_DIAS_ANTES * 24 * 60 * 60 * 1000) {
        const rodada = abrirRodadaAuto(groupJid, {
          id: `${ligaKey}:${proxima.dataInicio}`,
          liga: ligaKey,
          ligaNome: liga.nome,
          jogos: proxima.jogos,
        });
        if (rodada) {
          // Slot já reivindicado em disco na abertura: se o envio falhar,
          // não reenvia (a lista fica visível no comando do bolão).
          try {
            await socket.sendMessage(groupJid, {
              text: textoAberturaRodada(rodada, getPrefix(groupJid)),
            });
            infoLog(`[BolaoAuto] rodada ${rodada.id} aberta em ${groupJid}`);
          } catch (error) {
            warningLog(`[BolaoAuto] falha ao anunciar abertura ${rodada.id}: ${error.message}`);
          }
          return;
        }
      }
    }
  }

  const rodada = auto.rodada;
  if (!rodada) return;
  const slug = (LIGAS[rodada.liga] || liga).slug;

  // Pontuar jogos encerrados.
  for (const jogo of rodada.jogos) {
    if (jogo.pontuado) continue;
    if (Date.now() < new Date(jogo.date).getTime()) continue;
    const events = await getScoreboard(slug, dataBRDe(jogo.date)).catch(() => []);
    const raw = events.find((e) => String(e.id) === String(jogo.eventId));
    const evento = raw ? normalizarEvento(raw, rodada.ligaNome) : null;
    const anulado =
      evento && /CANCEL|POSTPON|ABANDON/i.test(evento.statusName || "");
    const encerrado = evento && (evento.state === "post" || evento.completed);
    const velhoDemais = Date.now() - new Date(jogo.date).getTime() > 3 * 24 * 60 * 60 * 1000;
    if (!encerrado && !anulado && !velhoDemais) continue;

    const res = pontuarJogoAuto(
      groupJid,
      jogo.eventId,
      evento?.homeScore ?? 0,
      evento?.awayScore ?? 0,
      { anulado: Boolean(anulado || (!encerrado && velhoDemais)) }
    );
    if (!res.ok || res.jaPontuado) continue;
    for (const winner of res.winners) {
      // Claim do crédito antes de creditar: nunca paga duas vezes.
      if (reivindicarCreditoBolao(groupJid, jogo.eventId, winner.userId)) {
        try {
          creditarPremio(winner);
        } catch (error) {
          warningLog(`[BolaoAuto] falha ao creditar prêmio: ${error.message}`);
        }
      }
    }
    infoLog(
      `[BolaoAuto] jogo ${jogo.home} x ${jogo.away} pontuado (${res.winners.length} premiados)`
    );
  }

  // Encerrar a rodada e anunciar o vencedor (claim antes de enviar).
  const atual = listarGruposBolaoAuto().find((g) => g.groupJid === groupJid)?.auto?.rodada;
  if (atual && atual.jogos.every((j) => j.pontuado)) {
    const placar = placarRodadaAuto(atual);
    if (reivindicarAnuncioBolao(groupJid, `fim:${atual.id}`)) {
      const linhasJogos = atual.jogos.map((j) =>
        j.anulado
          ? `• ${j.home} x ${j.away} — anulado/adiado`
          : `• ${j.home} ${j.finalA} x ${j.finalB} ${j.away}`
      );
      const vencedor = placar[0];
      const texto =
        `🏁 *FIM DO BOLÃO DA RODADA — ${atual.ligaNome}*\n\n${linhasJogos.join("\n")}\n\n` +
        (vencedor
          ? `🏆 *Vencedor da rodada: ${vencedor.userName}* (${vencedor.pontos} pts)\n` +
            placar.slice(0, 5).map((r, i) => `${i + 1}º ${r.userName} — ${r.pontos} pts`).join("\n") +
            `\n\nPrêmios em XP e moedas já creditados. Ranking geral: *${getPrefix(groupJid)}bolao ranking*`
          : "Ninguém pontuou nesta rodada. Na próxima vai! 🍀");
      try {
        await socket.sendMessage(groupJid, { text: texto });
      } catch (error) {
        warningLog(`[BolaoAuto] falha ao anunciar fim ${atual.id}: ${error.message}`);
      }
    }
    concluirRodadaAuto(groupJid);
    infoLog(`[BolaoAuto] rodada ${atual.id} concluída em ${groupJid}`);
  }
}

async function tickBolao(socket) {
  for (const { groupJid, auto } of listarGruposBolaoAuto()) {
    try {
      await tickBolaoGrupo(socket, groupJid, auto);
    } catch (error) {
      warningLog(`[BolaoAuto] erro no grupo ${groupJid}: ${error.message}`);
    }
  }
}

// ── Alerta de jogo do time ───────────────────────────────────────────────

const membershipCache = new Map(); // userId -> { at, ok }

// true = ainda está no grupo de origem (ou em grupo oficial, se cadastrou
// no PV); false = saiu; lança se não deu pra verificar (não envia).
async function aindaNoGrupo(socket, alerta) {
  const hit = membershipCache.get(alerta.userId);
  if (hit && Date.now() - hit.at < 60 * 60 * 1000) return hit.ok;
  let ok;
  if (alerta.origemJid?.endsWith("@g.us")) {
    const meta = await socket.groupMetadata(alerta.origemJid);
    const ids = new Set();
    for (const p of meta?.participants || []) {
      for (const c of [p?.id, p?.lid, p?.phoneNumber, p?.jid]) {
        const digits = String(c || "").replace(/\D/g, "");
        if (digits) ids.add(digits);
      }
    }
    ok = ids.has(alerta.userId);
  } else {
    ok = Boolean(await pessoaAindaEmGrupoOficial(socket, [alerta.userId]));
  }
  membershipCache.set(alerta.userId, { at: Date.now(), ok });
  return ok;
}

export function escolherProximoJogo(agenda, agora = Date.now()) {
  const futuros = (agenda?.future || []).filter(
    (e) => new Date(e.date).getTime() >= agora - 3.5 * 60 * 60 * 1000
  );
  return futuros[0] || null;
}

function normalizarProximo(jogo, agenda) {
  if (!jogo) return null;
  return {
    eventId: jogo.eventId || "",
    date: jogo.date,
    home: jogo.home,
    away: jogo.away,
    league: jogo.league || agenda?.league || "",
    slug: agenda?.slug || null,
  };
}

async function enviarAlerta(socket, alerta, chave, texto, contador) {
  if (contador.enviados >= MAX_ENVIOS_ALERTA_TICK) return false;
  // Claim em disco (com teto diário) antes de enviar.
  if (!reivindicarEnvioAlerta(alerta.userId, chave)) return false;
  try {
    await socket.sendMessage(alerta.userJid, { text: texto });
    registrarSucessoAlerta(alerta.userId);
    contador.enviados++;
    await delay(1500);
    return true;
  } catch (error) {
    registrarErroAlerta(alerta.userId);
    warningLog(`[AlertaJogo] falha ao enviar pra ${alerta.userId}: ${error.message}`);
    return false;
  }
}

async function tickAlertaUsuario(socket, alerta, contador) {
  const agora = Date.now();

  // Resumo de fim de jogo da madrugada: sai de manhã (8h–11h).
  if (alerta.pendenteFim && horaBR() >= 8 && horaBR() < 11) {
    const pendente = alerta.pendenteFim;
    definirPendenteFim(alerta.userId, null);
    await enviarAlerta(socket, alerta, `resumo:${pendente.eventId}`, pendente.texto, contador);
  }

  // Manter o próximo jogo atualizado (refresh no máx. a cada 30 min).
  const proximo = alerta.proximoJogo;
  const proximoVelho =
    !proximo || new Date(proximo.date).getTime() < agora - 4 * 60 * 60 * 1000;
  if (proximoVelho && agora - (alerta.ultimoRefresh || 0) > 30 * 60 * 1000) {
    marcarRefreshAlerta(alerta.userId);
    const agenda = await getAgendaTimeESPN(alerta.time).catch(() => null);
    if (agenda) {
      atualizarProximoJogo(alerta.userId, normalizarProximo(escolherProximoJogo(agenda), agenda));
    }
    return; // próximo tick já usa o jogo novo
  }
  if (!proximo) return;

  const inicio = new Date(proximo.date).getTime();
  const naJanela = inicio - agora <= 70 * 60 * 1000 && agora - inicio <= 3.5 * 60 * 60 * 1000;
  if (!naJanela) return;

  // Só avisa quem continua no grupo; verificação falhou = não envia agora.
  let noGrupo;
  try {
    noGrupo = await aindaNoGrupo(socket, alerta);
  } catch {
    return;
  }
  if (!noGrupo) {
    desativarAlerta(alerta.userId, "saiu do grupo");
    infoLog(`[AlertaJogo] cadastro desativado (saiu do grupo): ${alerta.userId}`);
    return;
  }

  const slug = proximo.slug || alerta.slug;
  if (!slug) return;
  const events = await getScoreboard(slug, dataBRDe(proximo.date)).catch(() => []);
  const raw =
    events.find((e) => String(e.id) === String(proximo.eventId)) ||
    events.find((e) =>
      (e.competitions?.[0]?.competitors || []).some(
        (c) => String(c.team?.id) === String(alerta.teamId)
      )
    );
  const evento = raw ? normalizarEvento(raw, proximo.league) : null;
  const home = evento?.home || proximo.home;
  const away = evento?.away || proximo.away;
  const eventId = evento?.eventId || proximo.eventId || `${slug}:${proximo.date}`;
  const janela = dentroJanelaAlerta();

  // ~1h antes do jogo.
  if (inicio - agora > 0 && inicio - agora <= 70 * 60 * 1000 && janela) {
    await enviarAlerta(
      socket,
      alerta,
      `pre:${eventId}`,
      `⏰ *${alerta.time} joga daqui a pouco!*\n\n🆚 ${home} x ${away}\n📅 ${formatQuando(proximo.date)} (Brasília)` +
        (proximo.league ? `\n🏆 ${proximo.league}` : "") +
        `\n\nPra parar os alertas: mande *!alerta off* pro bot.`,
      contador
    );
  }

  if (!evento) return;
  const totalGols = (evento.homeScore || 0) + (evento.awayScore || 0);

  // Gol (polling de 5 min na janela do jogo + cache ESPN de 2 min).
  if (evento.state === "in") {
    const ultimo = alerta.ultimoPlacar?.[eventId] ?? 0;
    if (totalGols > ultimo) {
      registrarPlacarAlerta(alerta.userId, eventId, totalGols);
      if (janela) {
        await enviarAlerta(
          socket,
          alerta,
          `gol:${eventId}:${totalGols}`,
          `⚽ *GOOOL!* ${home} ${evento.homeScore} x ${evento.awayScore} ${away}` +
            (evento.clock ? ` (${evento.clock})` : ""),
          contador
        );
      }
    }
  }

  // Fim de jogo (fora da janela, vira resumo de manhã).
  if (evento.state === "post" || evento.completed) {
    registrarPlacarAlerta(alerta.userId, eventId, totalGols);
    const texto = `🏁 *Fim de jogo:* ${home} ${evento.homeScore} x ${evento.awayScore} ${away}` +
      (proximo.league ? `\n🏆 ${proximo.league}` : "");
    if (janela) {
      await enviarAlerta(socket, alerta, `fim:${eventId}`, texto, contador);
    } else if (!alerta.claims?.[`fim:${eventId}`]) {
      if (reivindicarEnvioAlerta(alerta.userId, `fim:${eventId}`)) {
        definirPendenteFim(alerta.userId, { eventId, texto });
      }
    }
    // Força refresh do próximo jogo no tick seguinte.
    atualizarProximoJogo(alerta.userId, null);
  }
}

async function tickAlertas(socket) {
  const contador = { enviados: 0 };
  for (const alerta of listarAlertasAtivos()) {
    try {
      await tickAlertaUsuario(socket, alerta, contador);
    } catch (error) {
      warningLog(`[AlertaJogo] erro no cadastro ${alerta.userId}: ${error.message}`);
    }
    if (contador.enviados >= MAX_ENVIOS_ALERTA_TICK) break;
  }
}

export function iniciarFutebolEngajamento(socket) {
  let rodando = false;
  const tick = async () => {
    if (rodando) return;
    rodando = true;
    try {
      await tickBolao(socket);
      await tickAlertas(socket);
    } catch (error) {
      warningLog(`[FutebolEngajamento] erro no tick: ${error.message}`);
    } finally {
      rodando = false;
    }
  };
  infoLog("[FutebolEngajamento] ativo: bolão auto (grupo com !bolao auto 1) + alerta de jogo opt-in");
  setTimeout(() => tick().catch(() => {}), 45 * 1000);
  setInterval(() => tick().catch(() => {}), TICK_MS);
}
