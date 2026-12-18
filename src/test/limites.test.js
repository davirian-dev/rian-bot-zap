import { test } from "node:test";
import assert from "node:assert/strict";
import { checarLimite, _resetLimitesTeste } from "../utils/rateLimit.js";

const base = { remoteJid: "123@g.us", type: "member" };

test("rajada: cooldown geral 3s, aviso uma vez só", () => {
  _resetLimitesTeste();
  const t = 1_000_000;
  assert.equal(checarLimite({ ...base, commandName: "daily", userId: "u1", agora: t }).allowed, true);
  const b1 = checarLimite({ ...base, commandName: "daily", userId: "u1", agora: t + 500 });
  assert.equal(b1.allowed, false);
  assert.equal(b1.avisar, true);
  const b2 = checarLimite({ ...base, commandName: "daily", userId: "u1", agora: t + 900 });
  assert.equal(b2.allowed, false);
  assert.equal(b2.avisar, false);
  assert.equal(checarLimite({ ...base, commandName: "daily", userId: "u1", agora: t + 3100 }).allowed, true);
});

test("categoria consulta: teto por minuto", () => {
  _resetLimitesTeste();
  let t = 2_000_000;
  for (let i = 0; i < 10; i++) {
    assert.equal(checarLimite({ ...base, commandName: "anime", userId: "u2", agora: t }).allowed, true);
    t += 3100; // passa o cooldown geral, fica dentro do minuto? 10*3.1=31s
  }
  const b = checarLimite({ ...base, commandName: "anime", userId: "u2", agora: t });
  assert.equal(b.allowed, false);
  assert.match(b.mensagem, /Limite de consultas/);
});

test("apertada: checarlink 2/min por pessoa", () => {
  _resetLimitesTeste();
  let t = 3_000_000;
  for (let i = 0; i < 2; i++) {
    assert.equal(checarLimite({ ...base, commandName: "checarlink", userId: "u3", agora: t }).allowed, true);
    t += 3100;
  }
  assert.equal(checarLimite({ ...base, commandName: "checarlink", userId: "u3", agora: t }).allowed, false);
  // outra pessoa não é afetada pelo teto individual
  assert.equal(checarLimite({ ...base, commandName: "checarlink", userId: "u4", agora: t }).allowed, true);
});

test("admin tem folga, moderação e dono nunca bloqueiam", () => {
  _resetLimitesTeste();
  const t = 4_000_000;
  assert.equal(checarLimite({ ...base, commandName: "daily", userId: "adm", isAdminUser: true, agora: t }).allowed, true);
  assert.equal(checarLimite({ ...base, commandName: "daily", userId: "adm", isAdminUser: true, agora: t + 1100 }).allowed, true);
  // tipo admin/owner (moderação) livre mesmo em rajada
  for (let i = 0; i < 5; i++) {
    assert.equal(checarLimite({ ...base, commandName: "ban", userId: "adm", type: "admin", agora: t + i }).allowed, true);
  }
  assert.equal(checarLimite({ ...base, commandName: "limites", userId: "adm", agora: t }).allowed, true);
});
