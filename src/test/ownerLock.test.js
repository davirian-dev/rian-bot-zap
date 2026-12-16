import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { OWNER_LID, OWNER_LIDS } from "../config.js";
import { checkPermission } from "../middlewares/index.js";
import { menuAdminMessage } from "../commands/admin/menuadmin.js";
import { menuIaMessage } from "../commands/member/menuia.js";
import { menuMessage } from "../menu.js";
import { dynamicCommand } from "../utils/dynamicCommand.js";

// Decisão do Davi (16/12/2026): comando de dono do bot = só ele usa e só ele vê.
const SUPERADMIN = "999999999999@lid";
const MEMBRO = "888888888888@lid";
const GRUPO = "120363000000000000@g.us";
const socketSuper = {
  groupMetadata: async () => ({
    owner: SUPERADMIN,
    participants: [
      { id: SUPERADMIN, admin: "superadmin" },
      { id: MEMBRO, admin: null },
    ],
  }),
};

test("owner: só o dono do bot passa (grupo e PV)", async () => {
  assert.equal(await checkPermission({ type: "owner", userLid: OWNER_LID, remoteJid: GRUPO, socket: socketSuper }), true);
  assert.equal(await checkPermission({ type: "owner", userLid: OWNER_LID, remoteJid: "5511999999999@s.whatsapp.net" }), true);
  // superadmin/dono do grupo NÃO passa
  assert.equal(await checkPermission({ type: "owner", userLid: SUPERADMIN, remoteJid: GRUPO, socket: socketSuper }), false);
  assert.equal(await checkPermission({ type: "owner", userLid: MEMBRO, remoteJid: GRUPO, socket: socketSuper }), false);
  assert.equal(await checkPermission({ type: "owner", userLid: SUPERADMIN, remoteJid: "5511999999999@s.whatsapp.net" }), false);
});

test("admin/member não quebraram", async () => {
  assert.equal(await checkPermission({ type: "admin", userLid: SUPERADMIN, remoteJid: GRUPO, socket: socketSuper }), true);
  assert.equal(await checkPermission({ type: "member", userLid: MEMBRO, remoteJid: GRUPO, socket: socketSuper }), true);
});

function aliasesOwner() {
  const dir = path.resolve("src/commands/owner");
  const aliases = new Set();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".js"))) {
    const t = fs.readFileSync(path.join(dir, f), "utf8");
    const m = t.match(/commands:\s*\[([^\]]*)\]/s);
    if (m) for (const a of m[1].matchAll(/"([^"]+)"/g)) aliases.add(a[1]);
  }
  return [...aliases];
}

test("menus visíveis não listam comando de dono", () => {
  const textos = {
    menuadmin: menuAdminMessage(GRUPO),
    menuia: menuIaMessage(GRUPO),
    menu: menuMessage(GRUPO),
  };
  for (const [nome, texto] of Object.entries(textos)) {
    for (const alias of aliasesOwner()) {
      const re = new RegExp(`(^|[\\s•*])[!/=.#]${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`);
      assert.ok(!re.test(texto), `${nome} vazou comando de dono: ${alias}`);
    }
  }
});

test("arquivos de menu/ajuda (member/admin) sem comando de dono", () => {
  const arquivos = [];
  const varrer = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) varrer(full);
      else if (/^(menu.*|como-usar)\.js$/.test(e.name)) arquivos.push(full);
    }
  };
  varrer(path.resolve("src/commands/member"));
  varrer(path.resolve("src/commands/admin"));
  arquivos.push(path.resolve("src/menu.js"), path.resolve("src/config/menuSelectable.js"));
  assert.ok(arquivos.length >= 8, "varredura de menus vazia");
  for (const f of arquivos) {
    const texto = fs.readFileSync(f, "utf8");
    for (const alias of aliasesOwner()) {
      const esc = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`(\\$\\{[a-z]+\\}|(^|[\\s•*"'\`])[!/=.#])${esc}(?![\\w-])`, "m");
      assert.ok(!re.test(texto), `${path.basename(f)} vazou comando de dono: ${alias}`);
    }
  }
});

function paramsFake({ commandName, userLid, remoteJid }) {
  const enviados = [];
  const push = async (...a) => { enviados.push(a.join(" ")); };
  return {
    enviados,
    params: {
      commandName,
      fullMessage: `!${commandName}`,
      prefix: "!",
      remoteJid,
      userLid,
      args: [],
      fullArgs: "",
      socket: socketSuper,
      webMessage: { key: { remoteJid, participant: userLid, fromMe: false }, message: { conversation: `!${commandName}` } },
      sendReply: push, sendErrorReply: push, sendWarningReply: push,
      sendSuccessReply: push, sendText: push, sendReact: async () => {},
      sendSuccessReact: async () => {},
    },
  };
}

test("não-dono chamando comando de dono: silêncio total", async () => {
  for (const cmd of ["menudono", "revelar", "exec", "setgeminiapikey"]) {
    const { enviados, params } = paramsFake({ commandName: cmd, userLid: SUPERADMIN, remoteJid: "5511999999999@s.whatsapp.net" });
    await dynamicCommand(params, Date.now());
    assert.equal(enviados.length, 0, `${cmd} respondeu pra não-dono: ${enviados.join(" | ")}`);
  }
  const g = paramsFake({ commandName: "revelar", userLid: SUPERADMIN, remoteJid: GRUPO });
  await dynamicCommand(g.params, Date.now());
  assert.equal(g.enviados.length, 0, `revelar em grupo respondeu pra superadmin: ${g.enviados.join(" | ")}`);
});

test("dono no PV pessoal (nao so self-chat): passa e recebe menudono", async () => {
  assert.ok(OWNER_LIDS.length >= 2, "OWNER_LIDS deve ter self + pessoal");
  for (const lid of OWNER_LIDS) {
    assert.equal(await checkPermission({ type: "owner", userLid: lid, remoteJid: lid }), true);
    const { enviados, params } = paramsFake({ commandName: "menudono", userLid: lid, remoteJid: lid });
    await dynamicCommand(params, Date.now());
    assert.ok(enviados.length > 0, "dono nao recebeu menudono no PV");
  }
});

test("menu no PV: texto visivel, sem lista interativa", async () => {
  const menu = (await import("../commands/member/menu.js")).default;
  const eventos = [];
  await menu.handle({
    remoteJid: OWNER_LIDS[1], fullArgs: "",
    sendSuccessReact: async () => eventos.push("react"),
    sendList: async () => eventos.push("lista"),
    sendImageFromFile: async () => eventos.push("imagem+texto"),
  });
  assert.deepEqual(eventos, ["react", "imagem+texto"]);
});

test("dono chamando menudono no PV: recebe o menu", async () => {
  const { enviados, params } = paramsFake({ commandName: "menudono", userLid: OWNER_LID, remoteJid: "5511999999999@s.whatsapp.net" });
  await dynamicCommand(params, Date.now());
  assert.ok(enviados.length > 0, "dono não recebeu o menudono");
});
