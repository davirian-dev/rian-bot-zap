import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Config isolada ANTES de importar o serviço.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ia-local-"));
process.env.IA_LOCAL_CONFIG_DB = path.join(tmp, "ia-local.json");
process.env.IA_LOCAL_ENABLED = "1";
process.env.IA_LOCAL_URL = "http://127.0.0.1:9/v1/chat/completions";
delete process.env.IA_LOCAL_GRUPOS_PERMITIDOS;

const {
  definirIaLocalGlobal,
  definirIaLocalGrupo,
  iaLocalAtivaNoGrupo,
  iaLocalHabilitadaGlobal,
  chamarIaLocal,
  checarRateLimitIaLocal,
} = await import("../services/iaLocal.js");

test("grupo comum sem marca interna não usa IA local", () => {
  definirIaLocalGrupo("111@g.us", { ligado: true });
  assert.equal(iaLocalAtivaNoGrupo("111@g.us"), false);
});

test("grupo demo marcado interno pelo dono usa IA local", () => {
  definirIaLocalGrupo("222@g.us", { ligado: true, interno: true });
  assert.equal(iaLocalAtivaNoGrupo("222@g.us"), true);
});

test("allowlist do .env libera grupo listado", () => {
  process.env.IA_LOCAL_GRUPOS_PERMITIDOS = "333@g.us";
  definirIaLocalGrupo("333@g.us", { ligado: true });
  assert.equal(iaLocalAtivaNoGrupo("333@g.us"), true);
  delete process.env.IA_LOCAL_GRUPOS_PERMITIDOS;
});

test("kill switch desliga global e religa", () => {
  definirIaLocalGlobal(false);
  assert.equal(iaLocalHabilitadaGlobal(), false);
  assert.equal(iaLocalAtivaNoGrupo("222@g.us"), false);
  definirIaLocalGlobal(true);
  assert.equal(iaLocalHabilitadaGlobal(), true);
});

test("chamarIaLocal fora do escopo reprova sem chamar backend", async () => {
  await assert.rejects(
    chamarIaLocal({ remoteJid: "999@g.us", sistema: "s", usuario: "oi" }),
    /fora do escopo interno/
  );
});

test("rate-limit do dono no PV é 3s e mensagem não fala em grupo", () => {
  const jid = "5500000000000@s.whatsapp.net";
  checarRateLimitIaLocal(jid, { internoDono: true, agora: 100000 });
  // 4s depois (teste real do Davi) já libera — antes batia nos 15s.
  checarRateLimitIaLocal(jid, { internoDono: true, agora: 104000 });
  assert.throws(
    () => checarRateLimitIaLocal(jid, { internoDono: true, agora: 105000 }),
    (e) => /Aguarde 2s/.test(e.message) && !/grupo/.test(e.message)
  );
});

test("rate-limit do grupo demo mantém 15s anti-spam", () => {
  const jid = "444@g.us";
  checarRateLimitIaLocal(jid, { agora: 200000 });
  assert.throws(
    () => checarRateLimitIaLocal(jid, { agora: 204000 }),
    /Aguarde 11s antes de usar a IA local de novo neste grupo\./
  );
  checarRateLimitIaLocal(jid, { agora: 215000 });
});
