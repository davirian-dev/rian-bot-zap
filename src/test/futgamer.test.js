import assert from "node:assert/strict";
import fs from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import {
  avancarCadastroJogador,
  claimDailyFutGamer,
  comandoPermitidoFutGamer,
  ehGrupoClub,
  ehGrupoFutGamer,
  enviarJornalFutGamer,
  exportarSiteFutGamer,
  formatarPerfilJogadorFutGamer,
  gerarEdicaoJornalFutGamer,
  hashJogador,
  iniciarCadastroJogador,
  lerConfigFutGamer,
  patenteFutGamer,
  rankingFutGamer,
  registrarMensagemFutGamer,
  salvarJogadorFutGamer,
} from "../services/futgamer.js";
import { parseJidsPromo } from "../services/promoGamerFutebol.js";

const FUT = "120363000000000001@g.us";
const CLUB = "120363000000000002@g.us";
const DESCONHECIDO = "120363000000000003@g.us";
const JOGADOR = "5571999990001@s.whatsapp.net";

let dir;
let opts;

function escrever(nome, dados) {
  fs.writeFileSync(path.join(dir, nome), JSON.stringify(dados, null, 2));
}

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "futgamer-"));
  opts = { dir, env: {} };
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

test("config nasce vazia e desligada: nenhum grupo FutGamer, nenhum XP", () => {
  const config = lerConfigFutGamer(opts);
  assert.deepEqual(config.grupos, []);
  assert.equal(config.flags.xp, false);
  assert.equal(config.flags.jornal, false);
  assert.equal(ehGrupoFutGamer(FUT, opts), false);
  assert.equal(
    registrarMensagemFutGamer({ remoteJid: FUT, participant: JOGADOR, pushName: "Davi" }, opts),
    null,
  );
});

test("gate por comunidade: Club/+18/risco fora da FutGamer, gamer/futebol/jogos dentro", () => {
  const casos = [
    [{ name: "casalzaum", commands: ["casalzaum"] }, "", false],
    [{ name: "kamaclub", commands: ["kamaclub"] }, "", false],
    [{ name: "desafiohot", commands: ["desafiohot"] }, "src/commands/member/jogos/desafiohot.js", false],
    [{ name: "quizliberal", commands: ["quizliberal"] }, "src/commands/member/jogos/quizliberal.js", false],
    [{ name: "confissao", commands: ["confissao"] }, "src/commands/member/jogos/confissao.js", false],
    [{ name: "revelar", commands: ["revelar", "rv"] }, "src/commands/owner/revelar.js", false],
    [{ name: "exec", commands: ["exec"] }, "src/commands/owner/exec.js", false],
    [{ name: "loja", commands: ["loja"] }, "", false],
    [{ name: "ia", commands: ["ia"] }, "", false],
    [{ name: "jogador", commands: ["jogador"], modules: ["gamer", "futebol"] }, "", true],
    [{ name: "bolao", commands: ["bolao"] }, "src/commands/member/futebol/bolao.js", true],
    [{ name: "epicgratis", commands: ["epicgratis"] }, "", true],
    [{ name: "rank", commands: ["rank"] }, "", true],
    [{ name: "sticker", commands: ["sticker"] }, "", true],
    [{ name: "menu", commands: ["menu"] }, "", true],
    // Adaptados: !perfil/!carteira ganham versão FutGamer no próprio comando.
    [{ name: "perfil", commands: ["perfil", "profile"] }, "", true],
    [{ name: "carteira", commands: ["carteira", "moedas", "saldo"] }, "", true],
    [{ name: "setperfil", commands: ["setperfil"] }, "", false],
  ];
  for (const [command, filePath, esperado] of casos) {
    assert.equal(
      comandoPermitidoFutGamer(command, filePath).permitido,
      esperado,
      `${command.name} esperado=${esperado}`,
    );
  }
  // Sub-argumento hot em jogo liberado também bloqueia.
  assert.equal(
    comandoPermitidoFutGamer({ name: "termo", commands: ["termo"] }, "", "hot").permitido,
    false,
  );
  assert.equal(
    comandoPermitidoFutGamer({ name: "termo", commands: ["termo"] }, "", "casa").permitido,
    true,
  );
});

test("ehGrupoClub: Club sim, FutGamer nunca, desconhecido não", () => {
  escrever("futgamer-groups.json", { grupos: [FUT], flags: { xp: true, jornal: false } });
  escrever("contatos-grupos.json", [
    { grupoId: CLUB, grupoNome: "Geral | Club Casalzaum" },
    // Mesmo se o tracker tiver mapeado a sala FutGamer antes do gate:
    { grupoId: FUT, grupoNome: "Geral | FutGamer" },
  ]);
  assert.equal(ehGrupoFutGamer(FUT, opts), true);
  assert.equal(ehGrupoClub(CLUB, opts), true);
  assert.equal(ehGrupoClub(FUT, opts), false);
  assert.equal(ehGrupoClub(DESCONHECIDO, opts), false);
});

test("XP/patente só contam em sala FutGamer com flag ligada, cooldown 30s", () => {
  escrever("futgamer-groups.json", { grupos: [FUT], flags: { xp: false, jornal: false } });
  const agora = new Date("2026-12-16T15:00:00Z");
  // Flag desligada: não conta nem na sala certa.
  assert.equal(
    registrarMensagemFutGamer({ remoteJid: FUT, participant: JOGADOR, pushName: "Davi" }, { ...opts, agora }),
    null,
  );

  escrever("futgamer-groups.json", { grupos: [FUT], flags: { xp: true, jornal: false } });
  // Grupo Club/desconhecido não infla FutGamer.
  assert.equal(
    registrarMensagemFutGamer({ remoteJid: CLUB, participant: JOGADOR }, { ...opts, agora }),
    null,
  );
  assert.equal(
    registrarMensagemFutGamer({ remoteJid: DESCONHECIDO, participant: JOGADOR }, { ...opts, agora }),
    null,
  );

  const primeira = registrarMensagemFutGamer(
    { remoteJid: FUT, participant: JOGADOR, pushName: "Davi" },
    { ...opts, agora },
  );
  assert.equal(primeira.xpGanho, 1);
  assert.equal(primeira.total, 1);

  // Dentro do cooldown: mensagem conta pra patente, XP não.
  const segunda = registrarMensagemFutGamer(
    { remoteJid: FUT, participant: JOGADOR, pushName: "Davi" },
    { ...opts, agora: new Date(agora.getTime() + 5000) },
  );
  assert.equal(segunda.xpGanho, 0);
  assert.equal(segunda.total, 2);
  assert.equal(segunda.xp, 1);

  const terceira = registrarMensagemFutGamer(
    { remoteJid: FUT, participant: JOGADOR, pushName: "Davi" },
    { ...opts, agora: new Date(agora.getTime() + 31000) },
  );
  assert.equal(terceira.xpGanho, 1);
  assert.equal(terceira.xp, 2);

  // Namespace separado: nada foi parar nos arquivos do Club.
  assert.equal(fs.existsSync(path.join(dir, "leveling.json")), false);
  assert.equal(fs.existsSync(path.join(dir, "atividade-membros.json")), false);
  assert.equal(fs.existsSync(path.join(dir, "economia-club.json")), false);
});

test("patentes FutGamer nos marcos do Club (50/200/500/1000/2000)", () => {
  assert.equal(patenteFutGamer(0).nome, "Noob");
  assert.equal(patenteFutGamer(49).nome, "Noob");
  assert.equal(patenteFutGamer(50).nome, "Resenha");
  assert.equal(patenteFutGamer(200).nome, "Titular");
  assert.equal(patenteFutGamer(500).nome, "Craque");
  assert.equal(patenteFutGamer(1000).nome, "Lenda");
  assert.equal(patenteFutGamer(2000).nome, "Lenda da FutGamer");
  assert.equal(patenteFutGamer(50).proxima.faltam, 150);
});

test("cadastro guiado salva jogador sem expor telefone", () => {
  const pergunta = iniciarCadastroJogador(JOGADOR, FUT, opts);
  assert.match(pergunta, /nick/i);
  const respostas = ["DaviFut", "Free Fire", "Mobile", "Itapuã", "Bahia", "Freestyle", "12/03"];
  let resultado = null;
  for (const resposta of respostas) {
    resultado = avancarCadastroJogador(JOGADOR, resposta, opts);
  }
  assert.equal(resultado.concluido, true);
  assert.equal(resultado.jogador.nick, "DaviFut");
  assert.equal(resultado.jogador.jogo, "Free Fire");
  assert.equal(resultado.jogador.bairro, "Itapuã");
  assert.equal(resultado.jogador.nascimento, "12/03");

  const perfil = formatarPerfilJogadorFutGamer(JOGADOR, opts);
  assert.match(perfil, /DaviFut/);
  assert.match(perfil, /Noob/);
  assert.doesNotMatch(perfil, /71999990001/);

  const bruto = fs.readFileSync(path.join(dir, "futgamer-jogadores.json"), "utf-8");
  assert.doesNotMatch(bruto, /71999990001/);
  assert.match(bruto, new RegExp(hashJogador(JOGADOR)));
});

test("moedas daily FutGamer são próprias e 1x por dia", () => {
  const agora = new Date("2026-12-16T15:00:00Z");
  const primeiro = claimDailyFutGamer(JOGADOR, "Davi", { ...opts, agora });
  assert.equal(primeiro.jaPegou, false);
  assert.ok(primeiro.valor >= 50 && primeiro.valor <= 150);
  const segundo = claimDailyFutGamer(JOGADOR, "Davi", { ...opts, agora });
  assert.equal(segundo.jaPegou, true);
  assert.equal(segundo.moedas, primeiro.moedas);
});

test("ranking e export do site no schema combinado, sem telefone", () => {
  escrever("futgamer-groups.json", { grupos: [FUT], flags: { xp: true, jornal: false } });
  salvarJogadorFutGamer(
    JOGADOR,
    { nick: "DaviFut", jogo: "Free Fire", plataforma: "Mobile", bairro: "Itapuã", time: "Bahia", posicao: "Freestyle" },
    opts,
  );
  const agora = new Date("2026-12-16T15:00:00Z");
  registrarMensagemFutGamer({ remoteJid: FUT, participant: JOGADOR, pushName: "Davi" }, { ...opts, agora });

  const ranking = rankingFutGamer("semana", { ...opts, agora });
  assert.equal(ranking[0].nick, "DaviFut");
  assert.equal(ranking[0].mensagens, 1);

  const payload = exportarSiteFutGamer({ ...opts, agora });
  assert.ok(payload.updatedAt);
  assert.equal(payload.jogadores[0].nick, "DaviFut");
  assert.equal(payload.jogadores[0].patente, "Noob");
  assert.equal(payload.jogadores[0].jogo, "Free Fire");
  assert.equal(payload.jogadores[0].aparicoesJornal, 0);
  assert.equal(payload.rankingSemana[0].nick, "DaviFut");
  assert.deepEqual(payload.jornal, { edicoes: [] });
  assert.doesNotMatch(JSON.stringify(payload), /71999990001/);
});

test("jornal: sem dado real não gera; com dado gera, conta aparição 1x e não duplica envio", async () => {
  // Sem dado: null, nada inventado.
  assert.equal(gerarEdicaoJornalFutGamer({ ...opts, persistir: true }), null);

  escrever("futgamer-groups.json", { grupos: [FUT], flags: { xp: true, jornal: true } });
  const agora = new Date("2026-12-20T22:00:00Z"); // domingo 19h BR
  salvarJogadorFutGamer(JOGADOR, { nick: "DaviFut", jogo: "Free Fire", nascimento: "21/12" }, opts);
  registrarMensagemFutGamer({ remoteJid: FUT, participant: JOGADOR, pushName: "Davi" }, { ...opts, agora });

  const { edicao, nova } = gerarEdicaoJornalFutGamer({ ...opts, agora, persistir: true });
  assert.equal(nova, true);
  assert.equal(edicao.topSemana[0].nick, "DaviFut");
  assert.equal(edicao.aniversariantes[0].nick, "DaviFut");
  assert.ok(edicao.manchetes.length >= 2);
  assert.doesNotMatch(JSON.stringify(edicao), /X1|venceu/i);

  // Segunda geração no mesmo dia: mesma edição, aparição não dobra.
  const deNovo = gerarEdicaoJornalFutGamer({ ...opts, agora, persistir: true });
  assert.equal(deNovo.nova, false);
  const jogadores = JSON.parse(fs.readFileSync(path.join(dir, "futgamer-jogadores.json"), "utf-8"));
  assert.equal(Object.values(jogadores.jogadores)[0].aparicoesJornal, 1);

  // Claim-before-send: primeiro envio sai, segundo (restart) não duplica.
  const enviados = [];
  const socket = {
    sendMessage: async (jid, conteudo) => {
      enviados.push({ jid, conteudo });
      return { key: { id: "msg-1" } };
    },
  };
  const primeiro = await enviarJornalFutGamer(socket, { ...opts, agora });
  assert.equal(primeiro.enviado, true);
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0].jid, FUT);

  const segundo = await enviarJornalFutGamer(socket, { ...opts, agora });
  assert.equal(segundo.enviado, false);
  assert.equal(enviados.length, 1);
});

test("jornal desligado não envia mesmo com grupo e dado", async () => {
  escrever("futgamer-groups.json", { grupos: [FUT], flags: { xp: true, jornal: false } });
  const enviados = [];
  const socket = { sendMessage: async () => enviados.push(1) };
  const resultado = await enviarJornalFutGamer(socket, opts);
  assert.equal(resultado.enviado, false);
  assert.equal(resultado.motivo, "desligado");
  assert.equal(enviados.length, 0);
});

test("promo/giro: lista de JIDs nova + compat com env antiga, inválidos fora", () => {
  assert.deepEqual(parseJidsPromo({}), []);
  assert.deepEqual(parseJidsPromo({ PROMO_GAMER_FUTEBOL_JID: FUT }), [FUT]);
  assert.deepEqual(
    parseJidsPromo({
      PROMO_GAMER_FUTEBOL_JIDS: `${FUT}, ${CLUB} , lixo, ${FUT}`,
      PROMO_GAMER_FUTEBOL_JID: DESCONHECIDO,
    }),
    [FUT, CLUB, DESCONHECIDO],
  );
});
