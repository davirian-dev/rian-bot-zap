import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  loadSavedContacts,
  upsertSavedContacts,
  isSavedContact,
  isSavedContactForMessage,
  getSavedContactsCount,
} from "../services/savedContacts.js";

describe("savedContacts service", () => {
  let tmpDir;
  let tmpFile;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rian-bot-saved-"));
    tmpFile = path.join(tmpDir, "saved-contacts.json");
    loadSavedContacts(tmpFile);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("identifies contacts with `name` (agenda) and ignores contacts with only `notify` (pushName)", () => {
    const res = upsertSavedContacts(
      [
        { id: "5571999998888@s.whatsapp.net", name: "João Amigo", notify: "João" },
        { id: "5571888887777@s.whatsapp.net", notify: "Desconhecido" },
      ],
      { filePath: tmpFile },
    );

    assert.equal(res.addedOrUpdated, 1);
    assert.ok(isSavedContact("5571999998888@s.whatsapp.net"));
    assert.ok(isSavedContact("5571999998888:12@s.whatsapp.net"));
    assert.equal(isSavedContact("5571888887777@s.whatsapp.net"), null);
    assert.equal(getSavedContactsCount(), 1);
  });

  it("persists to disk and reloads cleanly", () => {
    upsertSavedContacts(
      [{ id: "5571912345678@s.whatsapp.net", lid: "12345678901234@lid", name: "Marina" }],
      { filePath: tmpFile },
    );

    loadSavedContacts(tmpFile);
    assert.equal(getSavedContactsCount(), 1);
    assert.equal(isSavedContact("12345678901234@lid")?.name, "Marina");
    assert.equal(isSavedContact("5571912345678@s.whatsapp.net")?.name, "Marina");
  });

  it("removes contact when contacts.update sets name to null or empty string", () => {
    upsertSavedContacts(
      [{ id: "5571911112222@s.whatsapp.net", name: "Contato Temporário" }],
      { filePath: tmpFile },
    );
    assert.ok(isSavedContact("5571911112222@s.whatsapp.net"));

    const res = upsertSavedContacts(
      [{ id: "5571911112222@s.whatsapp.net", name: null }],
      { filePath: tmpFile },
    );
    assert.equal(res.removed, 1);
    assert.equal(isSavedContact("5571911112222@s.whatsapp.net"), null);
    assert.equal(getSavedContactsCount(), 0);
  });

  it("matches LID messages via remoteJidAlt or lidMapping fallback", async () => {
    upsertSavedContacts(
      [{ id: "5571933334444@s.whatsapp.net", name: "Parceiro" }],
      { filePath: tmpFile },
    );

    const viaAlt = await isSavedContactForMessage(null, {
      key: { remoteJid: "999999999@lid", remoteJidAlt: "5571933334444@s.whatsapp.net" },
    });
    assert.equal(viaAlt?.name, "Parceiro");

    const mockSocket = {
      signalRepository: {
        lidMapping: {
          getPNForLID: async (lid) => (lid === "888888888@lid" ? "5571933334444@s.whatsapp.net" : null),
        },
      },
    };
    const viaMapping = await isSavedContactForMessage(mockSocket, {
      key: { remoteJid: "888888888@lid" },
    });
    assert.equal(viaMapping?.name, "Parceiro");
  });

  it("matches Brazilian phone numbers with or without the 9th digit", () => {
    upsertSavedContacts(
      [{ id: "557188887777@s.whatsapp.net", name: "Sabrina Insta" }],
      { filePath: tmpFile },
    );

    assert.equal(isSavedContact("5571988887777@s.whatsapp.net")?.name, "Sabrina Insta");
  });
});
