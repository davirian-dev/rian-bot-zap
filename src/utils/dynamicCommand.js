import { addWarn, getWarnLimit } from "./warnSystem.js";
/**
 * Direcionador
 * de comandos.
 *
 * @author Dev Gui
 */
import { BOT_EMOJI, ONLY_GROUP_ID } from "../config.js";
import {
  DangerError,
  InvalidParameterError,
  WarningError,
} from "../errors/index.js";
import {
  checkPermission,
  hasTypeAndCommand,
  isAdmin,
  isBotOwner,
  isLink,
  isSpamOrBlockedLink,
  verifyPrefix,
} from "../middlewares/index.js";
import { processAutoSticker } from "../services/sticker.js";
import { registrarBonusEngajamento } from "../services/groupActivityTracker.js";

const GAME_BONUS_COMMANDS = new Set([
  "eununca",
  "voceprefere",
  "quemtem",
  "termo",
  "stop",
  "fariaounaofaria",
  "fetiche",
  "roleta",
  "batebola",
  "matchcollab",
  "historia",
  "quiz",
  "quizliberal",
  "bola8",
  "raspadinha",
  "sortudo",
  "vod",
]);
import { badMacHandler } from "./badMacHandler.js";
import { checkCommandCooldown, hasCommandCooldown } from "./commandCooldown.js";
import { checarLimite } from "./rateLimit.js";
import {
  getAutoResponderResponse,
  getPrefix,
  isActiveAntiLinkGroup,
  isActiveStrictAntiLinkGroup,
  isActiveAutoResponderGroup,
  isActiveAutoStickerGroup,
  isActiveGroup,
  isActiveOnlyAdmins,
  isHotModeDisabledGroup,
} from "./database.js";

const HOT_COMMANDS_BLOCKLIST = new Set([
  "dadoerotico",
  "fetiche",
  "roleta-fetiches",
  "forcahot",
  "garrafahot",
  "fariaounaofaria",
  "drink",
  "ngl",
  "verdadeoudesafio",
  "roleta",
  "shippar",
  "batebola",
  "matchcollab",
  "contoerotico",
  "desafiohot",
  "quizliberal",
  "vip",
  "pack3",
  "pix10",
  "pix69",
  "kamaclub",
  "beijar",
]);

const HOT_ALIASES_BLOCKLIST = new Set([
  "termohot",
  "stophot",
  "quemtemhot",
  "contohot",
  "beijarhot",
  "beijohot",
  "morder",
  "mordida",
  "abracarhot",
]);
import { findCommandImport, formatCommand, readCommandImports } from "./index.js";
import { isCommandAllowedForProfile } from "../config/moduleRegistry.js";
import { comandoPermitidoFutGamer, ehGrupoFutGamer } from "../services/futgamer.js";
import {
  PLANOS_CLIENTE,
  comandoPermitidoNoPlano,
  registrarUsoGrupo,
} from "../services/clientePlano.js";
import { errorLog } from "./logger.js";

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

async function findClosestCommand(rawName, remoteJid = "") {
  const input = formatCommand(rawName || "");
  if (!input || input.length < 3) return null;

  const imported = await readCommandImports();
  let best = null;

  for (const [scope, cmds] of Object.entries(imported)) {
    if (scope === "owner") continue;
    for (const cmd of cmds) {
      if (!Array.isArray(cmd?.commands)) continue;
      if (!isCommandAllowedForProfile(cmd, cmd.__filePath || "", undefined, scope)) continue;
      if (remoteJid && !comandoPermitidoNoPlano(cmd?.name, remoteJid).permitido) continue;
      if (remoteJid && ehGrupoFutGamer(remoteJid) && !comandoPermitidoFutGamer(cmd, cmd.__filePath || "").permitido) continue;
      for (const alias of cmd.commands) {
        const norm = formatCommand(alias);
        if (!norm || norm.length < 3) continue;
        const dist = levenshtein(input, norm);
        const maxDist = input.length <= 4 ? 1 : 2;
        const isPrefixMatch =
          input.length >= 4 && (norm.startsWith(input) || input.startsWith(norm)) && Math.abs(norm.length - input.length) <= 3;

        if (dist <= maxDist || isPrefixMatch) {
          const score = isPrefixMatch ? Math.min(dist, 1.5) : dist;
          if (!best || score < best.score) {
            best = { score, alias, cmd };
          }
        }
      }
    }
  }
  return best;
}

/**
 * @param {CommandHandleProps} paramsHandler
 * @param {number} startProcess
 */
export async function dynamicCommand(paramsHandler, startProcess) {
  const {
    commandName,
    fullMessage,
    prefix,
    remoteJid,
    sendErrorReply,
    sendReact,
    sendReply,
    sendWarningReply,
    socket,
    userLid,
    webMessage,
  } = paramsHandler;

  const isGroup = remoteJid?.endsWith("@g.us");
  const activeGroup = isGroup && isActiveGroup(remoteJid);

  const isStrictAntiLink =
    isActiveStrictAntiLinkGroup(remoteJid) ||
    remoteJid === "120363430157797204@g.us";

  if (activeGroup && isActiveAntiLinkGroup(remoteJid) && isSpamOrBlockedLink(fullMessage, isStrictAntiLink)) {
    if (!userLid || webMessage?.key?.fromMe || userLid === remoteJid) {
      return;
    }

    if (!(await isAdmin({ remoteJid, userLid, socket }))) {
      // 1. Apaga a mensagem com o link imediatamente
      try {
        await socket.sendMessage(remoteJid, {
          delete: {
            remoteJid,
            fromMe: false,
            id: webMessage.key.id,
            participant: webMessage.key.participant,
          },
        });
      } catch (delErr) {
        // Ignora erro se já foi deletado
      }

      // 2. Aplica advertência progressiva (Warn)
      const warns = addWarn(remoteJid, userLid, "Envio de link não autorizado");
      const limit = getWarnLimit(remoteJid);
      const userNum = userLid.split("@")[0];

      if (warns >= limit) {
        await socket.groupParticipantsUpdate(remoteJid, [userLid], "remove");
        await sendReply(
          `🚫 *@${userNum}* foi removido por atingir o limite de advertências (${warns}/${limit}) ao insistir no envio de links.`,
          [userLid]
        );
      } else {
        await sendReply(
          `⚠️ *@${userNum}*, links de outros grupos ou spam não são permitidos neste grupo!
Sua mensagem foi apagada.

📌 *Advertência:* ${warns}/${limit} (Ao atingir o limite você será removido).`,
          [userLid]
        );
      }

      return;
    }
  }

  let resolvedCommand;

  if (activeGroup && isActiveAutoStickerGroup(remoteJid)) {
    if (
      (webMessage.message?.imageMessage || webMessage.message?.videoMessage) &&
      verifyPrefix(prefix, remoteJid)
    ) {
      resolvedCommand = await findCommandImport(commandName);
    }

    if (
      resolvedCommand?.command?.name !== "sticker-audio" &&
      await processAutoSticker(paramsHandler)
    ) {
      return;
    }
  }

  if (ONLY_GROUP_ID && ONLY_GROUP_ID !== remoteJid) {
    return;
  }

  let type = null;
  let command = null;

  if (activeGroup) {
    if (!verifyPrefix(prefix, remoteJid)) {
      if (isActiveAutoResponderGroup(remoteJid)) {
        const response = getAutoResponderResponse(fullMessage);

        if (response) {
          await sendReply(response);
        }
      }

      if (fullMessage.toLocaleLowerCase().includes("prefixo")) {
        await sendReact(BOT_EMOJI);
        const groupPrefix = getPrefix(remoteJid);
        await sendReply(
          `O padrão é: ${groupPrefix}\nUse ${groupPrefix}menu para ver os comandos disponíveis!`,
        );
      }

      return;
    }

    ({ type, command } = resolvedCommand ?? (await findCommandImport(commandName)));

    if (!hasTypeAndCommand({ type, command })) {
      const suggestion = await findClosestCommand(commandName, remoteJid);
      if (suggestion) {
        const groupPrefix = getPrefix(remoteJid);
        const usageLine = suggestion.cmd.usage ? `\n📌 *Como usar:* ${suggestion.cmd.usage}` : "";
        const descLine = suggestion.cmd.description ? `\n📝 *O que faz:* ${suggestion.cmd.description}` : "";
        await sendWarningReply(
          `Não encontrei o comando *${groupPrefix}${commandName}*.\n\n` +
          `💡 *Você quis dizer:* *${groupPrefix}${suggestion.alias}*?` +
          `${descLine}${usageLine}`
        );
      }
      return;
    }

    // Comando de dono pra quem não é dono: silêncio (nem confirma que existe).
    if (type === "owner" && !isBotOwner({ userLid })) {
      return;
    }

    if (!(await checkPermission({ type, ...paramsHandler }))) {
      await sendErrorReply(
        "Você não tem permissão para executar este comando!",
      );
      return;
    }

    if (
      isActiveOnlyAdmins(remoteJid) &&
      !(await isAdmin({ remoteJid, userLid, socket }))
    ) {
      await sendWarningReply(
        "Somente administradores podem executar comandos!",
      );
      return;
    }

    if (isHotModeDisabledGroup(remoteJid)) {
      const cmdNorm = formatCommand(commandName || "");
      const subArg = (paramsHandler.args?.[0] || "").toLowerCase().trim();
      const isHotSub = subArg === "hot" || subArg === "liberal" || subArg === "+18";
      const isHotCommand =
        (HOT_COMMANDS_BLOCKLIST.has(command?.name) && command?.name !== "beijar") ||
        HOT_ALIASES_BLOCKLIST.has(cmdNorm) ||
        (["termo", "stop", "quemtem", "historia"].includes(command?.name) && isHotSub);

      if (isHotCommand) {
        await sendWarningReply(
          "🔒 Comandos +18 estão *desativados* neste grupo. (Admins podem liberar com `!modo-hot on`.)"
        );
        return;
      }
    }
  }

  if (!activeGroup) {
    if (!verifyPrefix(prefix, remoteJid)) {
      return;
    }
    ({ type, command } = resolvedCommand ?? (await findCommandImport(commandName)));
  }

  // Grupo inativo + comando de dono + não-dono: silêncio discreto.
  if (isGroup && !activeGroup && type === "owner" && !isBotOwner({ userLid })) {
    return;
  }

  if (isGroup && !isBotOwner({ userLid }) && !activeGroup) {
    if (
      verifyPrefix(prefix, remoteJid) &&
      hasTypeAndCommand({ type, command })
    ) {
      if (command.name !== "on") {
        await sendWarningReply(
          "Este grupo está desativado! Peça para o dono do grupo ativar o bot!",
        );
        return;
      }

      if (!(await checkPermission({ type, ...paramsHandler }))) {
        await sendErrorReply(
          "Você não tem permissão para executar este comando!",
        );
        return;
      }
    } else {
      return;
    }
  }

  if (!verifyPrefix(prefix, remoteJid)) {
    return;
  }

  const groupPrefix = getPrefix(remoteJid);

  if (fullMessage === groupPrefix) {
    await sendReact(BOT_EMOJI);
    await sendReply(
      `Este é meu prefixo! Use ${groupPrefix}menu para ver os comandos disponíveis!`,
    );

    return;
  }

  if (!hasTypeAndCommand({ type, command })) {
    const suggestion = await findClosestCommand(commandName, remoteJid);
    if (suggestion) {
      const usageLine = suggestion.cmd.usage ? `\n📌 *Como usar:* ${suggestion.cmd.usage}` : "";
      const descLine = suggestion.cmd.description ? `\n📝 *O que faz:* ${suggestion.cmd.description}` : "";
      await sendWarningReply(
        `Comando *${groupPrefix}${commandName}* não encontrado!\n\n` +
        `💡 *Você quis dizer:* *${groupPrefix}${suggestion.alias}*?` +
        `${descLine}${usageLine}`
      );
    } else {
      await sendWarningReply(
        `Comando não encontrado! Use ${groupPrefix}menu para ver os comandos disponíveis!`
      );
    }

    return;
  }

  // PV/geral: comando de dono pra não-dono também é silêncio discreto.
  if (type === "owner" && !isBotOwner({ userLid })) {
    return;
  }

  // Gate por comunidade (FutGamer na mesma instância do Club): em sala
  // FutGamer só roda gamer/futebol/jogos/midia/core; club/+18/risco fora,
  // mesmo no perfil "tudo". Fora de sala FutGamer, nada muda.
  if (isGroup && ehGrupoFutGamer(remoteJid)) {
    const gate = comandoPermitidoFutGamer(command, command.__filePath || "", paramsHandler.args?.[0] || "");
    if (!gate.permitido) {
      await sendWarningReply(
        "🎮 Aqui é sala *FutGamer* (gamer/futebol) — esse comando é de outra comunidade e não roda aqui. Vê o *!menugamer* ou o *!menufutebol*! ⚽",
      );
      return;
    }
  }

  // Perfil da instância (BOT_PROFILE): comando fora do perfil não executa.
  // Sem BOT_PROFILE o perfil é permissivo e nada muda; dono sempre passa,
  // menos comando desativado no perfil (ex.: risco fora do demo).
  if (!isCommandAllowedForProfile(command, command.__filePath || "", undefined, type)) {
    await sendWarningReply(
      "🔒 Esse comando não está liberado no perfil/plano atual do bot.",
    );
    return;
  }

  // Plano do cliente de aluguel (Básico/Médio/Completo por grupo):
  // só em perfil de cliente, dono isento. Fora de aluguel/demo, nada muda.
  if (type !== "owner" && !isBotOwner({ userLid })) {
    const gatePlano = comandoPermitidoNoPlano(command?.name, remoteJid);
    if (!gatePlano.permitido) {
      const minimo = PLANOS_CLIENTE[gatePlano.planoMinimo];
      await sendWarningReply(
        `📦 Esse comando é do plano *${minimo.nome}* (${minimo.preco}). Pra liberar, fala com o dono do bot.`,
      );
      return;
    }
  }

  // Se for comando de administrador no privado, restringe apenas a Davi & Mari / Casalzaum
  if (!isGroup && type !== "member") {
    if (!(await checkPermission({ type, ...paramsHandler }))) {
      await sendErrorReply(
        "⛔ Apenas os administradores (Davi & Mari / Casalzaum) podem executar este comando!"
      );
      return;
    }
  }

  // Limite geral de uso (cooldown + categoria + cota global): dono nunca,
  // moderação nunca, admin com folga. Aviso no máximo 1x por janela.
  if (!isBotOwner({ userLid })) {
    const adminGrupo = isGroup ? await isAdmin({ remoteJid, userLid, socket }).catch(() => false) : false;
    const limite = checarLimite({
      commandName: command?.name,
      userId: userLid || remoteJid,
      remoteJid,
      isAdminUser: adminGrupo,
      type,
    });
    if (!limite.allowed) {
      try {
        const fsB = await import("node:fs");
        const dbB = "database/uso-bloqueados.json";
        let b = {};
        try { b = JSON.parse(fsB.readFileSync(dbB, "utf-8")); } catch {}
        b[command?.name] = (b[command?.name] || 0) + 1;
        fsB.writeFileSync(dbB, JSON.stringify(b, null, 2));
      } catch {}
      if (limite.avisar && limite.mensagem) await sendWarningReply(limite.mensagem);
      return;
    }
  }

  // Cooldown e cota diária por usuário em comandos que consomem Spider X API (dono isento)
  if (hasCommandCooldown(command?.name)) {
    const isOwnerUser = await checkPermission({ type: "owner", ...paramsHandler }).catch(() => false);
    if (!isOwnerUser) {
      const cooldown = checkCommandCooldown(command?.name, userLid || remoteJid);
      if (!cooldown.allowed) {
        if (cooldown.reason === "daily_limit") {
          await sendWarningReply(
            `🛑 Você atingiu seu limite diário de *${cooldown.dailyLimit} usos* para *${cooldown.categoryLabel}* hoje. O limite reseta à meia-noite!`
          );
        } else {
          await sendWarningReply(
            `⏳ Aguarde *${cooldown.remainingSeconds}s* antes de usar outro comando de *${cooldown.categoryLabel || "IA"}*.`
          );
        }
        return;
      }
    }
  }

  // Aluguel vencido: bloqueia comandos (dono isento, !aluguel liberado)
  try {
    const fsA = await import("node:fs");
    const alug = JSON.parse(fsA.readFileSync("database/alugueis.json", "utf-8"));
    const reg = alug[remoteJid];
    if (reg && reg.expiraEm < Date.now() && !["aluguel", "renovar", "pagamento"].includes(command?.name)) {
      const isOwnerA = await checkPermission({ type: "owner", ...paramsHandler }).catch(() => false);
      if (!isOwnerA) { await sendWarningReply("⛔ O aluguel do bot neste grupo venceu. Fala com o dono pra renovar!"); return; }
    }
  } catch {}
  try {
    try { const fs2 = await import("node:fs"); const db = "database/uso-comandos.json"; let u = {}; try { u = JSON.parse(fs2.readFileSync(db, "utf-8")); } catch {} u[command?.name] = (u[command?.name] || 0) + 1; fs2.writeFileSync(db, JSON.stringify(u, null, 2)); } catch {}
    try { registrarUsoGrupo(remoteJid, command?.name); } catch {}
    await command.handle({
      ...paramsHandler,
      type,
      startProcess,
    });

    if (remoteJid?.endsWith("@g.us") && !ehGrupoFutGamer(remoteJid) && GAME_BONUS_COMMANDS.has(command?.name)) {
      registrarBonusEngajamento(
        userLid || remoteJid,
        3,
        paramsHandler?.webMessage?.pushName || "",
      );
    }
  } catch (error) {
    if (badMacHandler.handleError(error, `command:${command?.name}`)) {
      await sendWarningReply(
        "Erro temporário de sincronização. Tente novamente em alguns segundos.",
      );
      return;
    }

    if (badMacHandler.isSessionError(error)) {
      errorLog(
        `Erro de sessão durante execução de comando ${command?.name}: ${error.message}`,
      );
      await sendWarningReply(
        "Erro de comunicação. Tente executar o comando novamente.",
      );
      return;
    }

    if (error instanceof InvalidParameterError) {
      const hasUsageInMsg = command?.usage && error.message?.includes(command.usage);
      const usageTip = command?.usage && !hasUsageInMsg ? `\n\n📌 *Como usar:* ${command.usage}` : "";
      await sendWarningReply(`Parâmetros inválidos! ${error.message}${usageTip}`);
    } else if (error instanceof WarningError) {
      await sendWarningReply(error.message);
    } else if (error instanceof DangerError) {
      await sendErrorReply(error.message);
    } else if (error.isAxiosError) {
      const messageText = error.response?.data?.message || error.message;
      const url = error.config?.url || "URL não disponível";

      const isSpiderAPIError = url.includes("api.spiderx.com.br");

      await sendErrorReply(
        `Ocorreu um erro ao executar uma chamada remota para ${
          isSpiderAPIError ? "a Spider X API" : url
        } no comando ${command.name}!
      
📄 *Detalhes*: ${messageText}`,
      );
    } else {
      errorLog("Erro ao executar comando", error);
      await sendErrorReply(
        `Ocorreu um erro ao executar o comando ${command.name}!
      
📄 *Detalhes*: ${error.message}`,
      );
    }
  }
}
