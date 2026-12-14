import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ALL_BACKGROUND_JOBS, ALL_MODULES, loadBotProfile } from "../config/profile.js";
import { isCommandAllowedForProfile } from "../config/moduleRegistry.js";

const BOT_ROOT = fileURLToPath(new URL("../../", import.meta.url));

test("perfis aluguel e aluguel-pro carregam com Rian Bot e sem módulo club", () => {
  const aluguel = loadBotProfile("aluguel", {});
  const aluguelPro = loadBotProfile("aluguel-pro", {});

  assert.equal(aluguel.botName, "Rian Bot");
  assert.equal(aluguelPro.botName, "Rian Bot");
  assert.equal(aluguel.modulesSet.has("club"), false);
  assert.equal(aluguelPro.modulesSet.has("club"), false);
  assert.equal(aluguel.modulesSet.has("ia"), false);
  assert.equal(aluguelPro.modulesSet.has("ia"), true);
});

test("comandos exclusivos do club são bloqueados em aluguel e aluguel-pro", () => {
  const aluguel = loadBotProfile("aluguel", {});
  const aluguelPro = loadBotProfile("aluguel-pro", {});
  const club = loadBotProfile("club", {});

  const clubCmds = [
    ["casalzaum", "src/commands/member/casalzaum.js"],
    ["kamaclub", "src/commands/member/kamaclub.js"],
    ["pix10", "src/commands/member/pix10.js"],
    ["pix69", "src/commands/member/pix69.js"],
    ["acervo", "src/commands/member/acervo.js"],
    ["carteira", "src/commands/member/carteira.js"],
    ["aprovar", "src/commands/admin/aprovar.js"],
    ["membros", "src/commands/admin/membros.js"],
    ["roleta", "src/commands/member/liberal/roleta.js"],
    ["desafiohot", "src/commands/member/jogos/desafiohot.js"],
  ];

  for (const [name, filePath] of clubCmds) {
    const cmd = { name, commands: [name] };
    assert.equal(isCommandAllowedForProfile(cmd, filePath, aluguel), false, `${name} deveria ser bloqueado em aluguel`);
    assert.equal(isCommandAllowedForProfile(cmd, filePath, aluguelPro), false, `${name} deveria ser bloqueado em aluguel-pro`);
    assert.equal(isCommandAllowedForProfile(cmd, filePath, club), true, `${name} deveria ser permitido em club`);
  }
});

test("comandos de IA respeitam plano aluguel vs aluguel-pro", () => {
  const aluguel = loadBotProfile("aluguel", {});
  const aluguelPro = loadBotProfile("aluguel-pro", {});
  const club = loadBotProfile("club", {});

  const iaCmds = [
    ["gemini", "src/commands/member/ia/gemini.js"],
    ["menuia", "src/commands/member/menuia.js"],
    ["transcrever", "src/commands/member/transcrever.js"],
  ];

  for (const [name, filePath] of iaCmds) {
    const cmd = { name, commands: [name] };
    assert.equal(isCommandAllowedForProfile(cmd, filePath, aluguel), false, `${name} deveria ser bloqueado em aluguel`);
    assert.equal(isCommandAllowedForProfile(cmd, filePath, aluguelPro), true, `${name} deveria ser permitido em aluguel-pro`);
    assert.equal(isCommandAllowedForProfile(cmd, filePath, club), true, `${name} deveria ser permitido em club`);
  }
});

test("comandos core de moderação funcionam em todos os perfis", () => {
  const aluguel = loadBotProfile("aluguel", {});
  const aluguelPro = loadBotProfile("aluguel-pro", {});
  const club = loadBotProfile("club", {});

  const coreCmds = [
    ["ban", "src/commands/admin/ban.js"],
    ["anti-link", "src/commands/admin/anti-link.js"],
    ["warn", "src/commands/admin/warn.js"],
    ["menuadmin", "src/commands/admin/menuadmin.js"],
  ];

  for (const [name, filePath] of coreCmds) {
    const cmd = { name, commands: [name] };
    assert.equal(isCommandAllowedForProfile(cmd, filePath, aluguel), true);
    assert.equal(isCommandAllowedForProfile(cmd, filePath, aluguelPro), true);
    assert.equal(isCommandAllowedForProfile(cmd, filePath, club), true);
  }
});

test("sem BOT_PROFILE o padrão é permissivo: tudo ligado, igual a hoje", () => {
  const padrao = loadBotProfile("", {});

  assert.equal(padrao.id, "tudo");
  for (const mod of ALL_MODULES) assert.equal(padrao.modulesSet.has(mod), true, mod);
  for (const job of ALL_BACKGROUND_JOBS) assert.equal(padrao.backgroundJobs[job], true, job);
  assert.deepEqual([...padrao.disabledCommands], []);
});

test("perfil club cobre todos os módulos e jobs (ativar na instância atual não muda nada)", () => {
  const club = loadBotProfile("club", {});

  for (const mod of ALL_MODULES) assert.equal(club.modulesSet.has(mod), true, mod);
  for (const job of ALL_BACKGROUND_JOBS) assert.equal(club.backgroundJobs[job], true, job);
  assert.deepEqual([...club.disabledCommands], []);
});

test("perfil demo: tudo demonstrável ligado, club e risco fora", () => {
  const demo = loadBotProfile("demo", {});

  for (const mod of ["core", "midia", "jogos", "ia", "futebol", "gamer", "dev", "dinheiro"]) {
    assert.equal(demo.modulesSet.has(mod), true, mod);
  }
  assert.equal(demo.modulesSet.has("club"), false);

  // Jobs do Club e Pix real desligados na demonstração.
  for (const job of ["leadFollowUp", "exitFeedback", "dailyNewsDigest", "weeklyAgenda", "clubJobs", "dinheiro"]) {
    assert.equal(demo.backgroundJobs[job], false, job);
  }
  assert.equal(demo.backgroundJobs.futebolEngajamento, true);
  assert.equal(demo.backgroundJobs.wishlistMonitor, true);

  // Risco/comercial restrito: bloqueado até pro dono.
  for (const name of ["revelar", "hidetag", "divulgar", "exec", "pedidos", "ficha"]) {
    const cmd = { name, commands: [name] };
    assert.equal(
      isCommandAllowedForProfile(cmd, `src/commands/owner/${name}.js`, demo, "owner"),
      false,
      `${name} deveria ser bloqueado no demo`,
    );
  }

  // Club/+18 fora da demonstração pública.
  for (const name of ["menuclube", "casalzaum", "kamaclub", "roleta", "perfil"]) {
    const cmd = { name, commands: [name] };
    assert.equal(isCommandAllowedForProfile(cmd, "", demo, "member"), false, name);
  }
});

test("lotes novos respeitam os perfis (futebol, dev, gamer, dinheiro)", () => {
  const demo = loadBotProfile("demo", {});
  const aluguel = loadBotProfile("aluguel", {});
  const aluguelPro = loadBotProfile("aluguel-pro", {});
  const gamer = loadBotProfile("gamer", {});
  const futebol = loadBotProfile("futebol", {});

  const loteCmds = [
    ["bolao", "src/commands/member/futebol/bolao.js"],
    ["alerta-jogo", "src/commands/member/futebol/alerta-jogo.js"],
    ["status", "src/commands/member/status.js"],
    ["ssl", "src/commands/member/ssl.js"],
    ["pagespeed", "src/commands/member/pagespeed.js"],
    ["jogo", "src/commands/member/gamer/jogo.js"],
    ["live", "src/commands/member/gamer/live.js"],
    ["wishlist", "src/commands/member/gamer/wishlist.js"],
    ["loja", "src/commands/member/loja.js"],
    ["carrinho", "src/commands/member/carrinho.js"],
    ["pagamento", "src/commands/member/pagamento.js"],
    ["renovar", "src/commands/member/renovar.js"],
    ["achadinhos", "src/commands/member/achadinhos.js"],
  ];

  for (const [name, filePath] of loteCmds) {
    const cmd = { name, commands: [name] };
    assert.equal(isCommandAllowedForProfile(cmd, filePath, demo, "member"), true, `${name} no demo`);
    assert.equal(isCommandAllowedForProfile(cmd, filePath, aluguelPro, "member"), true, `${name} no aluguel-pro`);
    assert.equal(isCommandAllowedForProfile(cmd, filePath, aluguel, "member"), false, `${name} fora do aluguel básico`);
  }

  const bolao = { name: "bolao", commands: ["bolao"] };
  const jogo = { name: "jogo", commands: ["jogo"] };
  assert.equal(isCommandAllowedForProfile(bolao, "", futebol, "member"), true);
  assert.equal(isCommandAllowedForProfile(jogo, "", futebol, "member"), false);
  assert.equal(isCommandAllowedForProfile(jogo, "", gamer, "member"), true);
  assert.equal(isCommandAllowedForProfile(bolao, "", gamer, "member"), false);
});

test("dono administra qualquer perfil, mas disabledCommands vale pra ele também", () => {
  const aluguel = loadBotProfile("aluguel", {});
  const demo = loadBotProfile("demo", {});

  const menudono = { name: "menudono", commands: ["menudono", "menuowner", "donosmenu"] };
  assert.equal(isCommandAllowedForProfile(menudono, "", aluguel, "owner"), true);
  assert.equal(isCommandAllowedForProfile(menudono, "", demo, "owner"), true);

  const exec = { name: "exec", commands: ["exec"] };
  assert.equal(isCommandAllowedForProfile(exec, "", aluguel, "owner"), true);
  assert.equal(isCommandAllowedForProfile(exec, "", demo, "owner"), false);
});

test("perfil desconhecido cai no padrao enxuto, nunca em tudo ligado", () => {
  const typo = loadBotProfile("demo-typo", {});
  assert.equal(typo.id, "padrao");
  assert.equal(typo.modulesSet.has("club"), false);
  assert.equal(typo.modulesSet.has("dinheiro"), false);
});

test("todos os comandos reais passam no padrão sem BOT_PROFILE e no perfil club", async () => {
  const permissivo = loadBotProfile("", {});
  const club = loadBotProfile("club", {});
  const commandsDir = path.join(BOT_ROOT, "src", "commands");
  const files = readdirSync(commandsDir, { recursive: true })
    .filter((file) => file.endsWith(".js") && file.includes(path.sep))
    .map((file) => path.join(commandsDir, file));

  assert.ok(files.length > 300, `esperava 300+ comandos, achei ${files.length}`);

  for (const file of files) {
    const scope = path.relative(commandsDir, file).split(path.sep)[0];
    const { default: command } = await import(pathToFileURL(file).href);
    if (!command || !Array.isArray(command.commands)) continue;
    assert.equal(
      isCommandAllowedForProfile(command, file, permissivo, scope),
      true,
      `${command.name} bloqueado no padrão permissivo`,
    );
    assert.equal(
      isCommandAllowedForProfile(command, file, club, scope),
      true,
      `${command.name} bloqueado no perfil club`,
    );
  }
});

test("mock !menu/!menudono: demo esconde aba do Club, padrão mantém, menudono mostra perfil e ativação", () => {
  const script = `
    const { menuListPayload } = await import("./src/menu.js");
    const { menuDonoMessages } = await import("./src/commands/owner/menudono.js");
    const rows = menuListPayload("120363000000000000@g.us").sections.flatMap((s) => s.rows.map((r) => r.rowId));
    console.log(JSON.stringify({ rows, dono: menuDonoMessages("120363000000000000@g.us").join("\\n") }));
  `;

  const run = (env) =>
    JSON.parse(
      execFileSync(process.execPath, ["--input-type=module", "-e", script], {
        cwd: BOT_ROOT,
        env: { ...process.env, ...env },
        encoding: "utf-8",
      }).trim().split("\n").at(-1),
    );

  const padrao = run({ BOT_PROFILE: "" });
  assert.ok(padrao.rows.includes("!menuclube"), "padrão mantém aba do Club");
  assert.ok(padrao.rows.includes("!loja"), "padrão mantém loja");
  assert.ok(!padrao.rows.includes("!menudono"), "menudono nunca na lista tocável");
  assert.match(padrao.dono, /Perfil ativo: tudo/);
  assert.match(padrao.dono, /BOT_PROFILE=demo/);

  const demo = run({ BOT_PROFILE: "demo" });
  assert.ok(!demo.rows.includes("!menuclube"), "demo esconde aba do Club");
  assert.ok(!demo.rows.includes("!vip"), "demo esconde VIP do Club");
  assert.ok(demo.rows.includes("!menugamer"), "demo mostra gamer");
  assert.ok(demo.rows.includes("!menufutebol"), "demo mostra futebol");
  assert.ok(demo.rows.includes("!loja"), "demo mostra loja");
  assert.match(demo.dono, /Perfil ativo: demo/);
});
