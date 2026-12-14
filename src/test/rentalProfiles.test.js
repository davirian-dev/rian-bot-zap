import assert from "node:assert/strict";
import { test } from "node:test";
import { loadBotProfile } from "../config/profile.js";
import { isCommandAllowedForProfile } from "../config/moduleRegistry.js";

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
