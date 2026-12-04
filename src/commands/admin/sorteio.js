import { PREFIX } from "../../config.js";

export default {
  name: "sorteio",
  description: "Sorteia membros aleatórios do grupo para prêmios, mimos ou VIP.",
  commands: ["sorteio", "sortear"],
  usage: `${PREFIX}sorteio [quantidade] [prêmio]

Exemplos:
${PREFIX}sorteio
${PREFIX}sorteio 2 VIP Mensal`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    args,
    isGroup,
    remoteJid,
    socket,
    sendErrorReply,
    sendText,
  }) => {
    if (!isGroup) {
      return await sendErrorReply("Este comando só pode ser usado em grupos.");
    }

    let quantity = 1;
    let prize = "";

    if (args.length > 0 && /^\d+$/.test(args[0])) {
      quantity = Math.max(1, Math.min(10, parseInt(args[0], 10)));
      prize = args.slice(1).join(" ").trim();
    } else if (args.length > 0) {
      prize = args.join(" ").trim();
    }

    const metadata = await socket.groupMetadata(remoteJid);
    const botId = socket.user?.id?.split(":")[0];
    const participants = (metadata?.participants || [])
      .map((p) => p.id)
      .filter((id) => id && (!botId || !id.startsWith(botId)));

    if (participants.length === 0) {
      return await sendErrorReply("Não foi possível listar membros do grupo.");
    }

    const pool = [...participants];
    const winners = [];
    const total = Math.min(quantity, pool.length);

    for (let i = 0; i < total; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      winners.push(pool.splice(idx, 1)[0]);
    }

    const mentionsText = winners
      .map((jid, i) => `${i + 1}. @${jid.split("@")[0]}`)
      .join("\n");

    const header = prize
      ? `🎉 *SORTEIO — ${prize.toUpperCase()}* 🎉`
      : "🎉 *RESULTADO DO SORTEIO* 🎉";

    await sendText(
      `${header}\n\n🏆 *Ganhador(es):*\n${mentionsText}`,
      winners
    );
  },
};
