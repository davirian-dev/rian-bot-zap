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
