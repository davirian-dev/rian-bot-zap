import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  activateGroup,
  deactivateGroup,
  activateExitGroup,
  deactivateExitGroup,
  activateWelcomeGroup,
  deactivateWelcomeGroup,
} from "../utils/database.js";
import { onGroupParticipantsUpdate } from "../middlewares/onGroupParticipantsUpdate.js";

describe("onGroupParticipantsUpdate deduplication", () => {
  const testGroupId = "120363999888777666@g.us";

  beforeEach(() => {
    activateGroup(testGroupId);
    activateExitGroup(testGroupId);
    activateWelcomeGroup(testGroupId);
  });

  afterEach(() => {
    deactivateExitGroup(testGroupId);
    deactivateWelcomeGroup(testGroupId);
    deactivateGroup(testGroupId);
  });

  it("does not send public exit message (disabled) when remove fires twice for the same JID", async () => {
    const sent = [];
    const socket = {
      groupMetadata: async () => ({ subject: "Portaria | Club Casalzaum" }),
      sendMessage: async (jid, payload) => {
        sent.push({ jid, payload });
      },
    };

    await onGroupParticipantsUpdate({
      data: "558487497190@s.whatsapp.net",
      remoteJid: testGroupId,
      socket,
      action: "remove",
    });

    await onGroupParticipantsUpdate({
      data: "558487497190@s.whatsapp.net",
      remoteJid: testGroupId,
      socket,
      action: "remove",
    });

    // Mensagem publica de saida desativada (efeito manada); so alerta interno/pesquisa discreta.
    assert.equal(sent.filter((m) => m.jid === testGroupId).length, 0);
  });

  it("does not send public exit message (disabled) across LID+phoneNumber and phone JID", async () => {
    const sent = [];
    const socket = {
      groupMetadata: async () => ({ subject: "Portaria | Club Casalzaum" }),
      sendMessage: async (jid, payload) => {
        sent.push({ jid, payload });
      },
    };

    await onGroupParticipantsUpdate({
      data: {
        id: "111222333444555@lid",
        phoneNumber: "5584999990000@s.whatsapp.net",
      },
      remoteJid: testGroupId,
      socket,
      action: "remove",
    });

    await onGroupParticipantsUpdate({
      data: "5584999990000@s.whatsapp.net",
      remoteJid: testGroupId,
      socket,
      action: "remove",
    });

    assert.equal(sent.filter((m) => m.jid === testGroupId).length, 0);
  });

  it("sends only one welcome message when add fires twice across LID+phoneNumber and phone JID", async () => {
    const sent = [];
    const socket = {
      groupMetadata: async () => ({ subject: "Portaria | Club Casalzaum" }),
      sendMessage: async (jid, payload) => {
        sent.push({ jid, payload });
      },
    };

    await onGroupParticipantsUpdate({
      data: {
        id: "777888999000@lid",
        phoneNumber: "5584988887777@s.whatsapp.net",
      },
      remoteJid: testGroupId,
      socket,
      action: "add",
    });

    await onGroupParticipantsUpdate({
      data: "5584988887777@s.whatsapp.net",
      remoteJid: testGroupId,
      socket,
      action: "add",
    });

    const groupMsgs = sent.filter((m) => m.jid === testGroupId);
    assert.equal(groupMsgs.length, 1);
    assert.match(groupMsgs[0].payload.text, /Portaria do Club Casalzaum/);
    assert.ok(groupMsgs[0].payload.text.length < 1500);
  });

  it("skips welcome and exit messages in community announcement groups", async () => {
    const sent = [];
    const socket = {
      groupMetadata: async () => ({
        subject: "Club Casalzaum",
        isCommunityAnnounce: true,
        announce: true,
      }),
      sendMessage: async (jid, payload) => {
        sent.push({ jid, payload });
      },
    };

    await onGroupParticipantsUpdate({
      data: "5584977776666@s.whatsapp.net",
      remoteJid: testGroupId,
      socket,
      action: "add",
    });

    await onGroupParticipantsUpdate({
      data: "5584977776666@s.whatsapp.net",
      remoteJid: testGroupId,
      socket,
      action: "remove",
    });

    assert.equal(sent.length, 0);
  });
});
