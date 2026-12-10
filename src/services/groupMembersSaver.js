/**
 * Serviço de Rastreamento e Armazenamento de Membros de Grupos
 * Captura todos os contatos que já estão nos grupos e salva automaticamente
 * qualquer novo membro que for entrando em tempo real.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { infoLog, errorLog, successLog } from "../utils/logger.js";
import { salvarDadosPainelPrivados } from "./clubCasalzaumSync.js";
import { getActiveSocket } from "../connection.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BOT_GRUPOS_DB = path.resolve(__dirname, "../../database/contatos-grupos.json");
const TRIAGENS_DB = path.resolve(__dirname, "../../database/triagens-club.json");

/**
 * Lê os contatos salvos de grupos
 */
export function lerContatosGrupos() {
  try {
    if (fs.existsSync(BOT_GRUPOS_DB)) {
      const data = fs.readFileSync(BOT_GRUPOS_DB, "utf-8");
      return JSON.parse(data || "[]");
    }
  } catch (_) {}
  return [];
}

/**
 * Salva a lista de contatos dos grupos no banco e sincroniza com o Painel Web
 */
export function salvarContatosGrupos(lista, { syncRemote = true } = {}) {
  try {
    const jsonStr = JSON.stringify(lista, null, 2);
    fs.writeFileSync(BOT_GRUPOS_DB, jsonStr, "utf-8");

    if (syncRemote) {
      salvarDadosPainelPrivados("contatos-grupos", lista);
    }
  } catch (err) {
    errorLog(`[GroupMembersSaver] Erro ao salvar contatos dos grupos: ${err.message}`);
  }
}

/**
 * Verifica se o grupo pertence oficialmente ao Club Casalzaum (11 grupos da Comunidade + Portaria)
 */
function ehGrupoOficialClub(grupoNome) {
  const g = String(grupoNome || "").toLowerCase();
  if (!g) return false;
  if (
    g.includes("teste") ||
    g.includes("test do bot") ||
    g.includes("não-mono") ||
    g.includes("nao-mono") ||
    g.includes("prévia vip") ||
    g.includes("previa vip")
  ) {
    return false;
  }
  return (
    g.includes("club casalzaum") ||
    g.includes("portaria") ||
    g.includes("triagem") ||
    g.includes("casais & solteiras") ||
    g.includes("casadas e solteiras") ||
    g.includes("40+ liberal") ||
    g.includes("criadores & network") ||
    g.includes("contos eróticos") ||
    g.includes("contos eroticos") ||
    g.includes("salvador & região") ||
    g.includes("salvador & regiao") ||
    g.includes("festas & eventos") ||
    g.includes("promoções & ofertas") ||
    g.includes("promocoes & ofertas") ||
    g.includes("geral |")
  );
}

/**
 * Sincroniza todos os membros de todos os grupos oficiais onde o bot está participando
 */
export async function sincronizarTodosGrupos(socket) {
  try {
    if (!socket || typeof socket.groupFetchAllParticipating !== "function") {
      return { totalContatos: 0, totalGrupos: 0 };
    }

    infoLog("[GroupTracker] 🔄 Iniciando varredura limpa dos grupos oficiais do Club Casalzaum...");
    const grupos = await socket.groupFetchAllParticipating();
    const gruposEntries = Object.entries(grupos || {}).filter(([, meta]) =>
      ehGrupoOficialClub(meta?.subject)
    );

    const contatosAnteriores = lerContatosGrupos();
    const mapaAnterior = new Map();
    contatosAnteriores.forEach((c) => {
      if (c?.fone && c?.grupoId) mapaAnterior.set(`${c.fone}|${c.grupoId}`, c);
    });

    const contatosAtuais = [];
    let novosCount = 0;

    // Carrega triagens existentes para enriquecer com nomes reais conhecidos
    let triagens = [];
    try {
      if (fs.existsSync(TRIAGENS_DB)) {
        triagens = JSON.parse(fs.readFileSync(TRIAGENS_DB, "utf-8") || "[]");
      }
    } catch (_) {}

    const dataAgora = new Date().toLocaleDateString("pt-BR") + " " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

    for (const [groupId, meta] of gruposEntries) {
      const grupoNome = meta.subject || "Club Casalzaum";
      const participants = meta.participants || [];

      for (const p of participants) {
        const jid = p.id || "";
        const fone = jid.split("@")[0].replace(/[^0-9]/g, "");
        if (!fone) continue;

        const lead = triagens.find((t) => t.fone === fone);
        const anterior = mapaAnterior.get(`${fone}|${groupId}`);
        let nomeContato = lead?.nome || anterior?.nome || `Membro (${fone.slice(-4)})`;

        if (nomeContato.toLowerCase().includes("camila") || lead?.perfil?.includes("Mulher")) {
          nomeContato = lead?.nome || anterior?.nome || "Camila Solteira";
        }

        if (!anterior) novosCount++;

        contatosAtuais.push({
          id: anterior?.id || `grp-${fone}-${Date.now()}`,
          fone: fone,
          jid: jid,
          nome: nomeContato,
          grupoId: groupId,
          grupoNome: grupoNome,
          isAdmin: p.admin === "admin" || p.admin === "superadmin",
          dataRegistro: anterior?.dataRegistro || dataAgora,
          status: "No Grupo",
          perfil: (lead?.perfil && lead.perfil !== "Em Identificação") ? lead.perfil : (anterior?.perfil || "Membro do Grupo")
        });
      }
    }

    salvarContatosGrupos(contatosAtuais);
    successLog(`[GroupTracker] ✅ Varredura limpa concluída! ${gruposEntries.length} grupos oficiais, ${contatosAtuais.length} vínculos ativos (${novosCount} novos).`);
    return {
      totalGrupos: gruposEntries.length,
      totalContatos: contatosAtuais.length,
      novos: novosCount
    };
  } catch (err) {
    errorLog(`[GroupTracker] Erro ao sincronizar grupos: ${err.message}`);
    return { totalContatos: 0, totalGrupos: 0, erro: err.message };
  }
}

/**
 * Registra a entrada de novos participantes em tempo real via evento Baileys
 */
export async function registrarEventoParticipante(socket, data) {
  try {
    const { id: remoteJid, participants, action } = data;
    if (!remoteJid || !participants || !participants.length) return;

    // Trata entrada e saída de membros
    if (action !== "add" && action !== "remove") return;

    let grupoNome = "Grupo WhatsApp";
    try {
      const meta = await socket.groupMetadata(remoteJid);
      if (meta && meta.subject) {
        grupoNome = meta.subject;
      }
    } catch (_) {}

    if (!ehGrupoOficialClub(grupoNome)) return;

    const contatos = lerContatosGrupos();
    if (action === "remove") {
      const removidosFones = new Set(
        participants.map((p) => (typeof p === "string" ? p : p?.id || "").split("@")[0].replace(/[^0-9]/g, "")).filter(Boolean)
      );
      const filtrados = contatos.filter((c) => !(c.grupoId === remoteJid && removidosFones.has(c.fone)));
      if (filtrados.length !== contatos.length) {
        salvarContatosGrupos(filtrados);
        infoLog(`[GroupTracker] 📤 Removido(s) ${contatos.length - filtrados.length} contato(s) que saíram de "${grupoNome}".`);
      }
      return;
    }
    let triagens = [];
    try {
      if (fs.existsSync(TRIAGENS_DB)) {
        triagens = JSON.parse(fs.readFileSync(TRIAGENS_DB, "utf-8") || "[]");
      }
    } catch (_) {}

    const agora = new Date();
    const dataHoraStr = agora.toLocaleDateString("pt-BR") + " " + agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

    for (const p of participants) {
      const jid = typeof p === "string" ? p : p.id;
      const fone = (jid || "").split("@")[0].replace(/[^0-9]/g, "");
      if (!fone) continue;

      infoLog(`[GroupTracker] 📥 NOVO MEMBRO DETECTADO: +${fone} acabou de entrar no grupo "${grupoNome}"!`);

      // 1. Salva nos contatos de grupos
      const existeNoGrupo = contatos.some(c => c.fone === fone && c.grupoId === remoteJid);
      if (!existeNoGrupo) {
        contatos.unshift({
          id: `grp-${fone}-${Date.now()}`,
          fone: fone,
          jid: jid,
          nome: `Novo Membro (${fone.slice(-4)})`,
          grupoId: remoteJid,
          grupoNome: grupoNome,
          isAdmin: false,
          dataRegistro: dataHoraStr,
          status: "Entrou Recentemente",
          perfil: "Entrou no Grupo"
        });
      }

      // 2. Se o grupo for do Club Casalzaum (Portaria, Geral, etc.), cria / atualiza na triagem oficial
      const triagemExiste = triagens.find(t => t.fone === fone);
      if (!triagemExiste) {
        triagens.unshift({
          id: "t-" + Date.now(),
          data: dataHoraStr,
          nome: `Membro Portaria (${fone.slice(-4)})`,
          fone: fone,
          perfil: "Em Identificação",
          cidade: "Identificando...",
          idade: "Não informada",
          experiencia: `Entrou no grupo: ${grupoNome}`,
          referencia: "Entrou no Grupo WhatsApp",
          valor: "Isento (Grátis)",
          status: "Entrou na Portaria / Grupo",
          origem: `Grupo: ${grupoNome}`
        });
      } else {
        triagemExiste.status = `Entrou no Grupo: ${grupoNome}`;
      }
    }

    salvarContatosGrupos(contatos);

    // Sincroniza triagens atualizadas com a nova entrada
    try {
      fs.writeFileSync(TRIAGENS_DB, JSON.stringify(triagens, null, 2), "utf-8");
      salvarDadosPainelPrivados("dados-triagem", triagens);
    } catch (_) {}

    successLog(`[GroupTracker] ✅ Contato(s) de quem entrou no grupo "${grupoNome}" salvo(s) com sucesso no banco e painel!`);
  } catch (err) {
    errorLog(`[GroupTracker] Erro ao registrar evento de participante: ${err.message}`);
  }
}

let groupSyncTimeout = null;
let groupSyncInterval = null;

/**
 * Inicia o rastreamento periódico dos grupos
 */
export function iniciarRastreamentoGrupos(socket) {
  if (groupSyncTimeout) clearTimeout(groupSyncTimeout);
  if (groupSyncInterval) clearInterval(groupSyncInterval);

  const runSync = () => {
    const liveSocket = getActiveSocket() || socket;
    const readyState = liveSocket?.ws?.readyState ?? liveSocket?.ws?.socket?.readyState;
    if (
      !liveSocket ||
      !liveSocket.authState?.creds?.registered ||
      (readyState !== undefined && readyState !== 1)
    ) {
      return;
    }
    sincronizarTodosGrupos(liveSocket);
  };

  // Executa uma varredura após 8 segundos para estabilização da conexão
  groupSyncTimeout = setTimeout(runSync, 8000);

  // Reexecuta periodicamente a cada 15 minutos para manter 100% atualizado
  groupSyncInterval = setInterval(runSync, 15 * 60 * 1000);
}
