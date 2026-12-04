import { PREFIX } from "../../config.js";

function parseScheduleTime(rawTime) {
  const value = (rawTime || "").trim().toLowerCase();

  if (/^\d+s$/.test(value)) {
    return parseInt(value, 10) * 1000;
  }
  if (/^\d+m$/.test(value)) {
    return parseInt(value, 10) * 60 * 1000;
  }
  if (/^\d+h$/.test(value)) {
    return parseInt(value, 10) * 60 * 60 * 1000;
  }

  const clockMatch = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (clockMatch) {
    const hours = parseInt(clockMatch[1], 10);
    const minutes = parseInt(clockMatch[2], 10);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }

    const now = new Date();
    const target = new Date(now);
    target.setHours(hours, minutes, 0, 0);
    if (target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 1);
    }
    return target.getTime() - now.getTime();
  }

  return null;
}

function extractQuotedPoll(webMessage) {
  const quoted =
    webMessage?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  if (!quoted) return null;

  const pollMsg =
    quoted.pollCreationMessage ||
    quoted.pollCreationMessageV3 ||
    quoted.pollCreationMessageV2;

  if (!pollMsg?.name || !Array.isArray(pollMsg.options)) {
    return null;
  }

  const options = pollMsg.options
    .map((opt) => opt?.optionName?.trim())
    .filter(Boolean)
    .slice(0, 12)
    .map((optionName) => ({ optionName }));

  if (options.length < 2) return null;

  const singleChoice = Number(pollMsg.selectableOptionsCount) === 1;
  return { question: pollMsg.name.trim(), options, singleChoice };
}

export default {
  name: "agendar-enquete",
  description:
    "Agenda uma enquete por tempo/horário (ou respondendo uma enquete já enviada).",
  commands: ["agendar-enquete", "enquete-agendar"],
  usage: `${PREFIX}agendar-enquete 10m (respondendo uma enquete)
ou:
${PREFIX}agendar-enquete 10m [--multi]
Pergunta
Opção 1
Opção 2`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    fullArgs,
    webMessage,
    sendErrorReply,
    sendSuccessReply,
    sendPoll,
  }) => {
    const isMulti = /--multi\b/i.test(fullArgs || "");
    const cleaned = (fullArgs || "").replace(/--multi\b/gi, "").trim();

    const quotedPoll = extractQuotedPoll(webMessage);
    if (quotedPoll) {
      const timeInMs = parseScheduleTime(cleaned);
      if (!timeInMs || timeInMs <= 0) {
        return await sendErrorReply(
          "Informe o tempo após o comando. Ex: `!agendar-enquete 10m` ou `!agendar-enquete 20:30`."
        );
      }

      const singleChoice = isMulti ? false : quotedPoll.singleChoice;
      await sendSuccessReply(
        `📊 Enquete agendada para daqui a *${cleaned}* (${singleChoice ? "escolha única" : "múltipla escolha"}).`
      );

      setTimeout(async () => {
        await sendPoll(quotedPoll.question, quotedPoll.options, singleChoice);
      }, timeInMs);
      return;
    }

    const lines = cleaned
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    let rawTime = "";
    let question = "";
    let optionNames = [];

    if (lines.length >= 4 && parseScheduleTime(lines[0])) {
      rawTime = lines[0];
      question = lines[1];
      optionNames = lines.slice(2, 14);
    } else {
      const slashIndex = cleaned.lastIndexOf("/");
      if (slashIndex !== -1) {
        const pollPart = cleaned.slice(0, slashIndex).trim();
        rawTime = cleaned.slice(slashIndex + 1).trim();
        const parts = pollPart
          .split("|")
          .map((item) => item.trim())
          .filter(Boolean);
        question = parts[0] || "";
        optionNames = parts.slice(1, 13);
      }
    }

    const timeInMs = parseScheduleTime(rawTime);
    if (!timeInMs || timeInMs <= 0 || !question || optionNames.length < 2) {
      return await sendErrorReply(
        `Formato inválido.\n\n*Jeito rápido:* responda uma enquete com \`${PREFIX}agendar-enquete 10m\`\n\n*Ou envie em linhas:*\n${PREFIX}agendar-enquete 10m\nPergunta\nOpção 1\nOpção 2`
      );
    }

    const options = optionNames.map((optionName) => ({ optionName }));

    await sendSuccessReply(
      `📊 Enquete agendada para daqui a *${rawTime}* (${isMulti ? "múltipla escolha" : "escolha única"}).`
    );

    setTimeout(async () => {
      await sendPoll(question, options, !isMulti);
    }, timeInMs);
  },
};
