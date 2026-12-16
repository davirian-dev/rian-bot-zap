import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { loadBotProfile } from "../config/profile.js";
import { isCommandAllowedForProfile } from "../config/moduleRegistry.js";
import { menuClienteListPayload, menuClienteMessage } from "../menu.js";
import {
  adicionarHorario,
  adicionarItemCatalogo,
  analisarBrCodePix,
  atualizarAgendamento,
  comandoPermitidoNoPlano,
  definirConfigClienteGrupo,
  gerarBrCodePix,
  listarAgendamentos,
  listarCatalogo,
  pedirAgendamento,
  registrarUsoGrupo,
  relatorioUsoGrupo,
  removerItemCatalogo,
} from "../services/clientePlano.js";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cliente-plano-"));
const DB = path.join(tmp, "cliente-grupos.json");
const USO = path.join(tmp, "uso-grupos.json");
const GRUPO = "120363000000000000@g.us";

test("menu Básico não mostra Completo, Club nem dono; Completo mostra atendimento", () => {
  const aluguel = loadBotProfile("aluguel", {});
  const pro = loadBotProfile("aluguel-pro", {});

  const basico = menuClienteMessage(GRUPO, {
    profile: aluguel,
    config: { plano: "basico", negocio: "Barbearia do Zé", catalogo: [], horarios: [], agendamentos: [] },
  });
  assert.match(basico, /BARBEARIA DO ZÉ/);
  assert.match(basico, /Plano \*Básico\*/);
  assert.doesNotMatch(basico, /catalogo|agendar|cobrar|menuia|relatorio/);
  assert.doesNotMatch(basico, /club|casalzaum|menudono|revelar/i);

  const completo = menuClienteMessage(GRUPO, {
    profile: pro,
    config: { plano: "completo", negocio: "", catalogo: [], horarios: [], agendamentos: [] },
  });
  assert.match(completo, /RIAN BOT/);
  assert.match(completo, /!catalogo/);
  assert.match(completo, /!agendar/);
  assert.match(completo, /!cobrar/);
  assert.match(completo, /!menuia/);
  assert.doesNotMatch(completo, /club|casalzaum|menudono|revelar/i);
});

test("lista tocável demo (Completo) sem Club/dono; Básico sem Completo", () => {
  const demo = loadBotProfile("demo", {});
  const payloadDemo = menuClienteListPayload(GRUPO, {
    profile: demo,
    config: { plano: "completo", negocio: "", catalogo: [], horarios: [], agendamentos: [] },
  });
  const idsDemo = payloadDemo.sections.flatMap((s) => s.rows.map((r) => r.rowId));
  assert.ok(idsDemo.includes("!catalogo"));
  assert.ok(!idsDemo.some((id) => /club|menudono|revelar/.test(id)));

  const aluguel = loadBotProfile("aluguel", {});
  const payloadBasico = menuClienteListPayload(GRUPO, {
    profile: aluguel,
    config: { plano: "basico", negocio: "", catalogo: [], horarios: [], agendamentos: [] },
  });
  const idsBasico = payloadBasico.sections.flatMap((s) => s.rows.map((r) => r.rowId));
  assert.ok(!idsBasico.includes("!catalogo"));
  assert.ok(!idsBasico.includes("!relatorio"));
});

test("gate de plano: Básico barrado no Completo/Médio, Completo passa, fora de cliente não barra", () => {
  definirConfigClienteGrupo(GRUPO, { plano: "basico" }, DB);
  const aluguel = loadBotProfile("aluguel", {});
  const pro = loadBotProfile("aluguel-pro", {});
  const club = loadBotProfile("club", {});

  assert.equal(comandoPermitidoNoPlano("catalogo", GRUPO, { profile: aluguel, custom: DB }).permitido, false);
  assert.equal(comandoPermitidoNoPlano("relatorio", GRUPO, { profile: aluguel, custom: DB }).permitido, false);
  assert.equal(comandoPermitidoNoPlano("menu", GRUPO, { profile: aluguel, custom: DB }).permitido, true);
  assert.equal(comandoPermitidoNoPlano("catalogo", GRUPO, { profile: club, custom: DB }).permitido, true);

  definirConfigClienteGrupo(GRUPO, { plano: "completo" }, DB);
  assert.equal(comandoPermitidoNoPlano("catalogo", GRUPO, { profile: pro, custom: DB }).permitido, true);
  assert.equal(comandoPermitidoNoPlano("relatorio", GRUPO, { profile: pro, custom: DB }).permitido, true);
});

test("comandos novos respeitam módulo do perfil (dinheiro só aluguel-pro/demo)", () => {
  const aluguel = loadBotProfile("aluguel", {});
  const pro = loadBotProfile("aluguel-pro", {});
  for (const nome of ["catalogo", "agendar", "cobrar"]) {
    const cmd = { name: nome, commands: [nome] };
    assert.equal(isCommandAllowedForProfile(cmd, `src/commands/member/${nome}.js`, aluguel), false, nome);
    assert.equal(isCommandAllowedForProfile(cmd, `src/commands/member/${nome}.js`, pro), true, nome);
  }
  const cliente = { name: "cliente", commands: ["cliente"] };
  assert.equal(isCommandAllowedForProfile(cliente, "src/commands/member/cliente.js", aluguel), true);
});

test("CRUD catálogo e agendamento com status pendente→confirmado", () => {
  const add = adicionarItemCatalogo(GRUPO, { nome: "Corte", preco: 35 }, DB);
  assert.equal(add.ok, true);
  assert.equal(listarCatalogo(GRUPO, DB).length, 1);
  assert.equal(adicionarItemCatalogo(GRUPO, { nome: "", preco: 0 }, DB).ok, false);
  assert.equal(removerItemCatalogo(GRUPO, 1, DB).nome, "Corte");
  assert.equal(listarCatalogo(GRUPO, DB).length, 0);

  assert.equal(adicionarHorario(GRUPO, "sábado 10h — corte", DB).ok, true);
  assert.equal(adicionarHorario(GRUPO, "sábado 10h — corte", DB).ok, false);
  const pedido = pedirAgendamento(GRUPO, { userLid: "123@lid", nome: "Teste", horario: "sábado 10h — corte" }, DB);
  assert.equal(pedido.ok, true);
  assert.equal(pedido.agendamento.status, "pendente");
  const confirmado = atualizarAgendamento(GRUPO, pedido.numero, { status: "confirmado" }, DB);
  assert.equal(confirmado.status, "confirmado");
  assert.equal(listarAgendamentos(GRUPO, DB).length, 1);
});

test("BR Code Pix: CRC válido, parse de volta, sem chave/valor não gera", () => {
  const brCode = gerarBrCodePix({
    chave: "cliente@exemplo.com",
    valor: 49.9,
    nome: "Barbearia do Zé",
    cidade: "Salvador",
    descricao: "Corte + barba",
    txid: "rian123",
  });
  assert.ok(brCode.startsWith("000201"));
  const analise = analisarBrCodePix(brCode);
  assert.equal(analise.valido, true);
  assert.equal(analise.valor, 49.9);
  assert.match(analise.conta, /br\.gov\.bcb\.pix/);
  assert.match(analise.conta, /cliente@exemplo\.com/);

  const adulterado = `${brCode.slice(0, -1)}${brCode.endsWith("0") ? "1" : "0"}`;
  assert.equal(analisarBrCodePix(adulterado).valido, false);
  assert.equal(gerarBrCodePix({ chave: "", valor: 10 }), null);
  assert.equal(gerarBrCodePix({ chave: "x", valor: 0 }), null);
});

test("relatório de uso por grupo agrega 7 dias sem dado pessoal", () => {
  registrarUsoGrupo(GRUPO, "menu", USO);
  registrarUsoGrupo(GRUPO, "menu", USO);
  registrarUsoGrupo(GRUPO, "catalogo", USO);
  registrarUsoGrupo("outro@g.us", "menu", USO);
  const rel = relatorioUsoGrupo(GRUPO, { dias: 7, custom: USO });
  assert.equal(rel.total, 3);
  assert.deepEqual(rel.ranking[0], { comando: "menu", usos: 2 });
});
