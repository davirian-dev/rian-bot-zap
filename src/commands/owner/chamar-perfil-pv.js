import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIX } from "../../config.js";
import { loadCreatorProfiles } from "../../services/creatorProfiles.js";
import { isActiveGroup } from "../../utils/database.js";
import { onlyNumbers } from "../../utils/index.js";
import { errorLog } from "../../utils/logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SENT_DB = path.resolve(__dirname, "../../../database/perfil-pv-enviados.json");

const MIN_DELAY_MS = 65_000;
const MAX_DELAY_MS = 120_000;
const DEFAULT_LIMIT = 15;
const MAX_LIMIT = 25;

let running = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelayMs() {
  return MIN_DELAY_MS + Math.floor(Math.random() * (MAX_DELAY_MS - MIN_DELAY_MS + 1));
}

function loadSentMap() {
  try {
    if (fs.existsSync(SENT_DB)) {
      const parsed = JSON.parse(fs.readFileSync(SENT_DB, "utf-8") || "{}");
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch (_) {}
  return {};
}

function saveSentMap(map) {
  fs.mkdirSync(path.dirname(SENT_DB), { recursive: true });
  fs.writeFileSync(SENT_DB, JSON.stringify(map, null, 2), "utf-8");
}

function buildMessageVariant(index) {
  const portal = "https://clubcasalzaum.vercel.app/comunidade/#afinidades";
  const variants = [
    `Oi! Tudo bem? Aqui é a moderação do *Club Casalzaum* 🥂\n\nEstamos atualizando as fichas do grupo para todo mundo saber quem é Casal *(e se os dois estão no grupo)*, Trisal, Solteira, Solteiro, Criador(a) +18 e se seu PV está liberado.\n\nQuando puder, manda no grupo ou aqui em 1 linha:\n• ${PREFIX}setperfil Seu Nome, Casal\n• ${PREFIX}setperfil Seu Nome, Solteira, 25 anos, Salvador/BA, Criadora e liberal, PV liberado\n_(Se for casal com cônjuge fora do grupo, use *Casal sem esposa* ou *Casal sem marido*.)_\n\n🌐 Aproveita e acessa a *Área de Membros no site* pra fazer seu cadastro, ler o *Jornal do Club* e ver tudo que tá rolando:\n👉 ${portal}\n🔑 *Senha deste mês:* 123`,
    `Salve! Passando rapidinho do *Club Casalzaum* 🔥\n\nCadastre seu perfil rápido com *${PREFIX}setperfil* (leva 10 segundos!) pra ficar identificado no grupo e aparecer no diretório fechado:\n• *${PREFIX}setperfil* João e Maria, Casal\n• *${PREFIX}setperfil* Luna, Solteira, 25 anos, Salvador/BA, Criadora e liberal, PV liberado\n_(Casais com cônjuge fora: use *Casal sem esposa* ou *Casal sem marido*.)_\n\n🗞️ Aproveita e entra no site pra ler o *Jornal do Club*, conferir as novidades e fazer seu cadastro:\n👉 ${portal}\n🔑 *Senha deste mês:* 123`,
    `Olá! Atualização rápida do *Club Casalzaum* ✨\n\nMande seu perfil em qualquer ordem com *${PREFIX}setperfil* (ex.: *${PREFIX}setperfil* Seu Nome, Casal, PV liberado) — depois dá pra ver todo mundo no grupo usando *${PREFIX}perfis*!\n\n🌐 E não deixe de acessar nossa *Área de Membros no site* para fazer seu cadastro e conferir o *Jornal do Club*:\n👉 ${portal}\n🔑 *Senha deste mês:* 123`,
  ];
  return variants[index % variants.length];
}

export default {
  name: "chamar-perfil-pv",
  description:
    "Envia convite seguro no PV (deduplicado, com pausa aleatória) para membros únicos da comunidade que ainda não preencheram !setperfil",
  commands: ["chamar-perfil-pv", "convidar-perfil"],
  usage: `${PREFIX}chamar-perfil-pv [--simular] [--limite 15]`,
  /**
   * @param {CommandHandleProps} props
   * @returns {Promise<void>}
   */
  handle: async ({ socket, fullArgs, sendReply, sendWaitReply, sendSuccessReply, sendErrorReply }) => {
    const raw = String(fullArgs || "").trim();
    const isDryRun = /--simular\b/i.test(raw);
    const resetSent = /--reset\b/i.test(raw);
    const limitMatch = raw.match(/--limite\s+(\d+)/i);
    const limit = Math.min(MAX_LIMIT, Math.max(1, Number(limitMatch?.[1]) || DEFAULT_LIMIT));

    if (resetSent) {
      saveSentMap({});
      await sendSuccessReply("Histórico de envios de *chamar-perfil-pv* zerado.");
      return;
    }

    if (running && !isDryRun) {
      await sendErrorReply("Já existe um envio em andamento. Aguarde finalizar antes de iniciar outro lote.");
      return;
    }

    const groupsMap = await socket.groupFetchAllParticipating();
    const allGroups = Object.values(groupsMap || {}).filter(
      (g) => g?.id?.endsWith("@g.us") && (isActiveGroup(g.id) || g.isCommunityAnnounce),
    );

    if (!allGroups.length) {
      await sendReply("Nenhum grupo ativo encontrado.");
      return;
    }

    // Prioriza o grupo de avisos da Comunidade se existir; caso contrário, deduplica entre todos os grupos ativos
    const communityAnnounce = allGroups.find((g) => g.isCommunityAnnounce);
    const sourceGroups = communityAnnounce ? [communityAnnounce] : allGroups;

    const botDigits = onlyNumbers(socket?.user?.id || "");
    const profiles = loadCreatorProfiles();
    const sentMap = loadSentMap();

    const uniqueTargets = new Map();
    let skippedAdmin = 0;
    let skippedHasProfile = 0;
    let skippedAlreadySent = 0;

    for (const group of sourceGroups) {
      const participants = Array.isArray(group.participants) ? group.participants : [];
      for (const p of participants) {
        const jid = p?.phoneNumber || p?.id || "";
        const digits = onlyNumbers(jid);
        if (!digits || digits === botDigits) continue;
        if (p?.admin) {
          skippedAdmin++;
          continue;
        }
        if (profiles[digits]) {
          skippedHasProfile++;
          continue;
        }
        if (sentMap[digits]) {
          skippedAlreadySent++;
          continue;
        }
        if (!uniqueTargets.has(digits)) {
          uniqueTargets.set(digits, { digits, jid: `${digits}@s.whatsapp.net` });
        }
      }
    }

    const pendingList = Array.from(uniqueTargets.values());
    const sourceLabel = communityAnnounce
      ? `Comunidade (${communityAnnounce.subject || "Avisos"})`
      : `${sourceGroups.length} grupos ativos (deduplicados)`;

    if (isDryRun || !pendingList.length) {
      await sendReply(
        `📊 *Simulação — Convite !setperfil no PV*\n\n` +
        `• *Origem:* ${sourceLabel}\n` +
        `• *Pendentes únicos:* *${pendingList.length}*\n` +
        `• *Já têm ficha (!setperfil):* ${skippedHasProfile}\n` +
        `• *Já receberam convite antes:* ${skippedAlreadySent}\n` +
        `• *Admins ignorados:* ${skippedAdmin}\n\n` +
        (pendingList.length
          ? `Para enviar um lote seguro de até *${limit}* pessoas (pausa de 65s–120s entre cada envio), rode:\n*${PREFIX}chamar-perfil-pv --limite ${limit}*`
          : `✅ Nenhum membro pendente no momento.`),
      );
      return;
    }

    const batch = pendingList.slice(0, limit);
    running = true;
    await sendWaitReply(
      `Iniciando lote seguro para *${batch.length}* de *${pendingList.length}* membros únicos (${sourceLabel})...\n⏱️ Pausa aleatória de 65s–120s entre mensagens para proteger o número.`,
    );

    let sentCount = 0;
    let failCount = 0;

    try {
      for (let i = 0; i < batch.length; i++) {
        const target = batch[i];
        try {
          await socket.sendMessage(target.jid, { text: buildMessageVariant(i) });
          sentMap[target.digits] = new Date().toISOString();
          saveSentMap(sentMap);
          sentCount++;
        } catch (err) {
          failCount++;
          errorLog(`[ChamarPerfilPV] Falha ao enviar para ${target.digits}: ${err?.message || err}`);
        }

        if (i < batch.length - 1) {
          await sleep(randomDelayMs());
        }
      }
    } finally {
      running = false;
    }

    const remaining = Math.max(0, pendingList.length - sentCount);
    await sendSuccessReply(
      `Lote finalizado!\n` +
      `✅ Enviados: *${sentCount}*\n` +
      `❌ Falhas: *${failCount}*\n` +
      `📋 Restantes para próximos lotes: *${remaining}*`,
    );
  },
};
