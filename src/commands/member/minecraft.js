import { PREFIX } from "../../config.js";

export default {
  name: "minecraft",
  description: "Status de servidor Minecraft (online, jogadores, versão)",
  commands: ["minecraft", "mcserver"],
  usage: `${PREFIX}minecraft mc.hypixel.net`,
  handle: async ({ fullArgs, sendReply }) => {
    const ip = (fullArgs || "").trim().split(/\s+/)[0];
    if (!ip || !/^[a-zA-Z0-9.-]+(:\d+)?$/.test(ip)) {
      return sendReply(`⛏️ Usa: *${PREFIX}minecraft ip-do-servidor*\nEx.: *${PREFIX}minecraft mc.hypixel.net*`);
    }
    let data;
    try {
      const r = await fetch(`https://api.mcsrvstat.us/3/${encodeURIComponent(ip)}`, {
        headers: { "User-Agent": "ClubCasalzaumBot/1.0 (WhatsApp community bot)" },
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw new Error(String(r.status));
      data = await r.json();
    } catch {
      return sendReply("⛏️ Não consegui consultar esse servidor agora.");
    }
    if (!data.online) {
      return sendReply(`⛏️ *${ip}*\n🔴 Offline ou não respondeu. Confere o IP e a porta.`);
    }
    const motd = (data.motd?.clean || []).join(" ").replace(/\s+/g, " ").trim();
    return sendReply(
      `⛏️ *${ip}*\n` +
        `🟢 Online\n` +
        `👥 Jogadores: ${data.players?.online ?? "?"} / ${data.players?.max ?? "?"}\n` +
        (data.version ? `🔢 Versão: ${data.version}\n` : "") +
        (motd ? `💬 ${motd.slice(0, 160)}` : "")
    );
  },
};
