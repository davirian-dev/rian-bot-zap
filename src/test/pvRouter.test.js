import assert from "node:assert/strict";
import fs from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import {
  COMUNIDADES,
  chaveContatoPv,
  detectarComunidadePorGrupos,
  ehComandoComunidade,
  intencaoComandoPv,
  interpretarEscolhaComunidade,
  marcarPerguntaPendentePv,
  mensagemBoasVindasFutGamer,
  mensagemPerguntaComunidade,
  obterContextoPv,
  salvarContextoPv,
  temPerguntaPendentePv,
} from "../services/pvRouter.js";

const FUT = "120363000000000001@g.us";
const CLUB = "120363000000000002@g.us";
const PESSOA = "5571999990001@s.whatsapp.net";
const PESSOA_LID = "123456789012345@lid";

let dir;
let opts;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "pv-router-"));
  opts = { dir, env: {} };
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

test("contato novo não tem contexto e a pergunta é neutra, sem detalhe do Club", () => {
  assert.equal(obterContextoPv([PESSOA], opts), null);
  const pergunta = mensagemPerguntaComunidade();
  assert.match(pergunta, /qual comunidade/);
  assert.match(pergunta, /FutGamer/);
  assert.match(pergunta, /Club Casalzaum/);
  assert.doesNotMatch(pergunta, /\+18|liberal|triagem|portaria/i);
});

test("escolha salva persiste, troca com !comunidade e limpa a pendência", () => {
  marcarPerguntaPendentePv([PESSOA], opts);
  assert.equal(temPerguntaPendentePv([PESSOA], opts), true);

  salvarContextoPv([PESSOA, PESSOA_LID], COMUNIDADES.FUTGAMER, "resposta-pergunta", opts);
  assert.equal(obterContextoPv([PESSOA], opts), "futgamer");
  assert.equal(obterContextoPv([PESSOA_LID], opts), "futgamer");
  assert.equal(temPerguntaPendentePv([PESSOA], opts), false);

  // Troca de contexto: mesmo contato, nova comunidade vence.
  salvarContextoPv([PESSOA], COMUNIDADES.CLUB, "comando-comunidade", opts);
  assert.equal(obterContextoPv([PESSOA], opts), "club");

  // Arquivo não guarda telefone/LID, só hash.
  const bruto = fs.readFileSync(path.join(dir, "pv-contexto.json"), "utf-8");
  assert.doesNotMatch(bruto, /5571999990001|123456789012345/);
  assert.match(bruto, new RegExp(chaveContatoPv(PESSOA)));
});

test("resposta à pergunta: 1/2 e nomes claros decidem, confirmação vaga não", () => {
  assert.equal(interpretarEscolhaComunidade("1"), "futgamer");
  assert.equal(interpretarEscolhaComunidade("2"), "club");
  assert.equal(interpretarEscolhaComunidade("FutGamer"), "futgamer");
  assert.equal(interpretarEscolhaComunidade("quero entrar na comunidade gamer"), "futgamer");
  assert.equal(interpretarEscolhaComunidade("quero entrar no Club Casalzaum"), "club");
  assert.equal(interpretarEscolhaComunidade("sim"), null);
  assert.equal(interpretarEscolhaComunidade("ok"), null);
  assert.equal(interpretarEscolhaComunidade("oi, tudo bem?"), null);
});

test("comando direto entrega a intenção; comando neutro não decide", () => {
  assert.equal(intencaoComandoPv("!jogador"), "futgamer");
  assert.equal(intencaoComandoPv("!jornalfutgamer"), "futgamer");
  assert.equal(intencaoComandoPv("!menugamer"), "futgamer");
  assert.equal(intencaoComandoPv("!setperfil Nome, Casal, Salvador"), "club");
  assert.equal(intencaoComandoPv("!menuclube"), "club");
  assert.equal(intencaoComandoPv("!rank"), null); // ambíguo: usa contexto salvo
  assert.equal(intencaoComandoPv("!perfil"), null);
  assert.equal(intencaoComandoPv("oi"), null);
  assert.equal(ehComandoComunidade("!comunidade"), true);
  assert.equal(ehComandoComunidade("!comunidade futgamer"), true);
  assert.equal(ehComandoComunidade("!jogador"), false);
});

test("boas-vindas FutGamer não cita Club nem triagem", () => {
  const texto = mensagemBoasVindasFutGamer();
  assert.match(texto, /FutGamer/);
  assert.match(texto, /davirian\.live/);
  assert.doesNotMatch(texto, /Casalzaum|triagem|portaria|liberal/i);
});

test("detecção por grupo conhecido: FutGamer, Club, ambas e nenhuma", async () => {
  const socket = {
    groupMetadata: async (jid) => {
      if (jid === FUT) return { participants: [{ id: PESSOA }] };
      if (jid === CLUB) return { participants: [{ id: "5571888880002@s.whatsapp.net" }] };
      throw new Error("sem acesso");
    },
  };
  const base = { ...opts, semCache: true, gruposFutGamer: [FUT], gruposClub: [CLUB] };
  assert.equal(await detectarComunidadePorGrupos(socket, [PESSOA], base), "futgamer");
  assert.equal(
    await detectarComunidadePorGrupos(socket, ["5571888880002@s.whatsapp.net"], base),
    "club",
  );
  assert.equal(
    await detectarComunidadePorGrupos(socket, ["5571777770003@s.whatsapp.net"], base),
    null,
  );

  const socketAmbas = {
    groupMetadata: async () => ({ participants: [{ id: PESSOA }] }),
  };
  assert.equal(await detectarComunidadePorGrupos(socketAmbas, [PESSOA], base), "ambas");

  // Sem JID FutGamer configurado (bot fora das salas): não detecta FutGamer,
  // mas também não quebra — escolha salva/comando cobre esse caso.
  assert.equal(
    await detectarComunidadePorGrupos(socket, [PESSOA], { ...opts, gruposFutGamer: [], gruposClub: [] }),
    null,
  );
});
