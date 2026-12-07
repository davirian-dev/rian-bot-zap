/**
 * Serviço de Captação e Armazenamento Automático de Triagens e Leads
 * Registra quem entra em contato, identifica se é casal, solteira ou solteiro,
 * e alimenta o Painel Administrativo do Club Casalzaum em tempo real.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { infoLog, errorLog } from "../utils/logger.js";
import { salvarDadosPainelPrivados } from "./clubCasalzaumSync.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BOT_DB_PATH = path.resolve(__dirname, "../../database/triagens-club.json");

/**
 * Lê a lista atual de triagens
 */
export function lerTriagens() {
  try {
    if (fs.existsSync(BOT_DB_PATH)) {
      const data = fs.readFileSync(BOT_DB_PATH, "utf-8");
      return JSON.parse(data || "[]");
    }
  } catch (_) {}
  return [];
}

/**
 * Salva a lista de triagens no banco do bot e sincroniza com o Painel Web
 */
export function salvarTriagens(triagens) {
  try {
    const jsonStr = JSON.stringify(triagens, null, 2);
    fs.writeFileSync(BOT_DB_PATH, jsonStr, "utf-8");

    salvarDadosPainelPrivados("dados-triagem", triagens);
  } catch (err) {
    errorLog(`[LeadCaptor] Erro ao salvar triagens: ${err.message}`);
  }
}

/**
 * Obtém lead cadastrado pelo número de telefone ou JID
 */
export function obterLeadPorTelefone(remoteJid) {
  if (!remoteJid) return null;
  const phoneOnly = remoteJid.replace(/[^0-9]/g, "");
  const triagens = lerTriagens();
  return triagens.find(t => 
    t.jid === remoteJid || 
    t.fone === phoneOnly || 
    (phoneOnly.length >= 8 && t.fone && t.fone.endsWith(phoneOnly.slice(-8))) ||
    (t.fone && phoneOnly.length >= 8 && phoneOnly.endsWith(t.fone.slice(-8)))
  ) || null;
}

/**
 * Atualiza status e dados de um lead aprovado
 */
export function atualizarStatusLead(remoteJid, novoStatus, dadosExtras = {}) {
  if (!remoteJid) return null;
  const triagens = lerTriagens();
  const phoneOnly = remoteJid.replace(/[^0-9]/g, "");
  
  let index = triagens.findIndex(t => 
    t.jid === remoteJid || 
    t.fone === phoneOnly || 
    (phoneOnly.length >= 8 && t.fone && t.fone.endsWith(phoneOnly.slice(-8)))
  );

  if (index !== -1) {
    if (novoStatus) triagens[index].status = novoStatus;
    triagens[index].jid = remoteJid;
    if (dadosExtras.nome) triagens[index].nome = dadosExtras.nome;
    if (dadosExtras.perfil) triagens[index].perfil = dadosExtras.perfil;
    if (dadosExtras.valor) triagens[index].valor = dadosExtras.valor;
    if (typeof dadosExtras.fichaRecebida === "boolean") triagens[index].fichaRecebida = dadosExtras.fichaRecebida;
    if (typeof dadosExtras.linkEnviado === "boolean") triagens[index].linkEnviado = dadosExtras.linkEnviado;
    if (typeof dadosExtras.verificacaoRecebida === "boolean") triagens[index].verificacaoRecebida = dadosExtras.verificacaoRecebida;
    if (typeof dadosExtras.confirmacaoMidiaEnviada === "boolean") triagens[index].confirmacaoMidiaEnviada = dadosExtras.confirmacaoMidiaEnviada;
    if (typeof dadosExtras.followUpEnviado === "boolean") triagens[index].followUpEnviado = dadosExtras.followUpEnviado;
    if (dadosExtras.ultimaTriagemEm) triagens[index].ultimaTriagemEm = dadosExtras.ultimaTriagemEm;
    triagens[index].ultimaAtualizacao = new Date().toISOString();
    salvarTriagens(triagens);
    infoLog(`[LeadCaptor] Status do lead ${triagens[index].nome} atualizado para: ${triagens[index].status}`);
    return triagens[index];
  } else {
    const agora = new Date();
    const dataFormatada = `${agora.toLocaleDateString("pt-BR")} ${agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
    const novoLead = {
      id: "t-" + Date.now(),
      data: dataFormatada,
      nome: dadosExtras.nome || `Membro (${phoneOnly ? phoneOnly.slice(-4) : "VIP"})`,
      fone: phoneOnly || remoteJid,
      jid: remoteJid,
      perfil: dadosExtras.perfil || "Casal Liberal",
      cidade: dadosExtras.cidade || "Salvador/BA",
      idade: "Não informada",
      experiencia: "Verificado pela Moderação",
      referencia: "WhatsApp PV",
      valor: dadosExtras.valor || "Isento (Grátis)",
      status: novoStatus || "Em Atendimento",
      fichaRecebida: Boolean(dadosExtras.fichaRecebida),
      linkEnviado: Boolean(dadosExtras.linkEnviado),
      verificacaoRecebida: Boolean(dadosExtras.verificacaoRecebida),
      confirmacaoMidiaEnviada: Boolean(dadosExtras.confirmacaoMidiaEnviada),
      followUpEnviado: Boolean(dadosExtras.followUpEnviado),
      createdAt: Date.now(),
      origem: "Aprovação Manual"
    };
    triagens.unshift(novoLead);
    salvarTriagens(triagens);
    infoLog(`[LeadCaptor] Novo lead aprovado manualmente salvo: ${novoLead.nome} (${novoStatus})`);
    return novoLead;
  }
}

/**
 * Marca que o lead enviou mídia de verificação anti-fake (foto/vídeo/áudio)
 */
export function marcarVerificacaoRecebida(remoteJid) {
  if (!remoteJid) return null;
  const existente = obterLeadPorTelefone(remoteJid);
  if (existente) {
    return atualizarStatusLead(remoteJid, existente.status, {
      verificacaoRecebida: true,
    });
  }
  return atualizarStatusLead(remoteJid, "Em Atendimento", {
    verificacaoRecebida: true,
  });
}

/**
 * Higieniza o campo Cidade/Estado removendo estado civil ou ruídos comuns
 */
export function limparCidade(rawCidade) {
  if (!rawCidade) return "";
  let cleaned = String(rawCidade)
    .replace(/^[*_~`:\s]+|[*_~`:\s]+$/g, "")
    .replace(/(?:[.,;\-/|]|\s)+\b(?:casados?|solteiros?|solteiras?|namorando|noivos?|uni[aã]o\s+est[aá]vel)\b\.?$/i, "")
    .trim();

  if (
    !cleaned ||
    cleaned.toLowerCase() === "identificando..." ||
    /^(?:casados?|solteiros?|solteiras?|namorando|noivos?|uni[aã]o\s+est[aá]vel|não\s+informad[ao])$/i.test(cleaned)
  ) {
    return "";
  }
  return cleaned;
}

/**
 * Extrai campos de uma mensagem de triagem oficial
 */
function parseTriagemMessage(text) {
  if (!text) return null;

  const upper = text.toUpperCase();
  if (!upper.includes("TRIAGEM OFICIAL") && !upper.includes("NOME / IDENTIFICAÇÃO")) {
    return null;
  }

  const getField = (pattern) => {
    const match = text.match(pattern);
    return match && match[1] ? match[1].trim().replace(/^[*_~`]+|[*_~`]+$/g, "") : "";
  };

  const nome = getField(/(?:Nome \/ Identificação|Nome|Identificação):?\*?\s*([^\n\r*]+)/i) || "Candidato";
  let perfil = getField(/Perfil:\*?\s*([^\n\r*]+)/i) || "Casal Liberal";
  const quemEntra = getField(/(?:Quem vai entrar nos grupos|Participação nos grupos):?\*?\s*([^\n\r*]+)/i) || "📱 Ambos no mesmo número de WhatsApp";
  const idade = getField(/Idade\(?s?\)?:\*?\s*([^\n\r*]+)/i) || "Não informada";
  const rawCidade = getField(/Cidade\/Estado:?\*?\s*([^\n\r]+)/i);
  const cidade = limparCidade(rawCidade);
  const experiencia = getField(/Experiência[^:]*:\*?\s*([^\n\r*]+)/i) || "Iniciante";
  const referencia = getField(/(?:Perfil de Referência|Link do Perfil de Criador|Link Criador)[^:]*:\*?\s*([^\n\r*]+)/i) || "Não informado";
  const objetivo = getField(/(?:Objetivo Principal|Objetivo):?\*?\s*([^\n\r*]+)/i) || "Encontros e conexões liberais";
  const vendeConteudo = getField(/Produz\/Vende Conteúdo:\*?\s*([^\n\r*]+)/i) || "Não";
  const collab = getField(/Interesse em Collab:\*?\s*([^\n\r*]+)/i) || "Não";
  const festas = getField(/Interesse em Festas:\*?\s*([^\n\r*]+)/i) || "Não";
  const compraConteudo = getField(/Comprador de Conteúdo:\*?\s*([^\n\r*]+)/i) || "Não";
  const regraPv = getField(/Regra do (?:seu )?PV:\*?\s*([^\n\r*]+)/i) || "🔒 PV com Permissão";
  const grupoInteresse = getField(/Subgrupo de Maior Interesse:\*?\s*([^\n\r*]+)/i) || "Geral";

  const isCriador = 
    upper.includes("CRIADOR +18") ||
    upper.includes("CRIADOR DE CONTEÚDO") ||
    upper.includes("ISENÇÃO ESPECIAL DE CRIADOR") ||
    upper.includes("PARCERIA CRIADOR");

  // Normalização do Perfil
  const pLower = perfil.toLowerCase();
  if (isCriador || pLower.includes("criador")) {
    perfil = "Homem Solteiro (Criador +18)";
  } else if (pLower.includes("casal")) {
    perfil = "Casal Liberal (Homem e Mulher)";
  } else if (pLower.includes("mulher") || pLower.includes("solteira")) {
    perfil = "Mulher Solteira";
  } else if (pLower.includes("homem") || pLower.includes("solteiro")) {
    perfil = "Homem Solteiro";
  }

  return { nome, perfil, idade, cidade, experiencia, referencia, objetivo, grupoInteresse, vendeConteudo, collab, festas, compraConteudo, regraPv };
}

/**
 * Analisa e registra mensagem recebida no painel
 */
export function capturarLead(remoteJid, text) {
  if (!remoteJid || !text) return null;

  const phoneOnly = remoteJid.replace(/[^0-9]/g, "");

  // Aceita tanto formato com 55 quanto LIDs numéricos do WhatsApp
  if (!phoneOnly || phoneOnly.length < 8) {
    return null;
  }

  const triagens = lerTriagens();

  // 1. Mensagem de Triagem Oficial Estruturada
  const parsed = parseTriagemMessage(text);
  if (parsed) {
    const agora = new Date();
    const dataFormatada = `${agora.toLocaleDateString("pt-BR")} ${agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;

    const isCriador = parsed.perfil.includes("Criador");
    const isCasal = parsed.perfil.includes("Casal");
    const isSolteiroComum = !isCasal && (parsed.perfil.includes("Homem") || parsed.perfil.includes("Solteiro")) && !isCriador;

    let valorLead = "Isento (Grátis)";
    let statusLead = "Aguardando Foto 👍 ou Áudio";

    if (isCriador) {
      valorLead = "Isento (Parceria Criador +18)";
      statusLead = "Aguardando Comprovação de Criador (Print / Link)";
    } else if (isSolteiroComum) {
      valorLead = "R$ 97,00 (Passe Semestral)";
      statusLead = "Aguardando Pagamento";
    }

    const anterior = triagens.find(t =>
      t.jid === remoteJid ||
      t.fone === phoneOnly ||
      (phoneOnly.length >= 8 && t.fone && t.fone.endsWith(phoneOnly.slice(-8)))
    );

    const novoRegistro = {
      id: anterior?.id || ("t-" + Date.now()),
      data: dataFormatada,
      nome: parsed.nome,
      fone: phoneOnly,
      jid: remoteJid,
      perfil: parsed.perfil,
      quemEntra: parsed.quemEntra,
      cidade: parsed.cidade || anterior?.cidade || "",
      idade: parsed.idade,
      experiencia: parsed.experiencia,
      referencia: parsed.referencia,
      objetivo: parsed.objetivo,
      grupoInteresse: parsed.grupoInteresse,
      vendeConteudo: parsed.vendeConteudo,
      collab: parsed.collab,
      festas: parsed.festas,
      compraConteudo: parsed.compraConteudo,
      regraPv: parsed.regraPv,
      valor: valorLead,
      status: statusLead,
      fichaRecebida: true,
      linkEnviado: Boolean(anterior?.linkEnviado),
      verificacaoRecebida: Boolean(anterior?.verificacaoRecebida),
      confirmacaoMidiaEnviada: Boolean(anterior?.confirmacaoMidiaEnviada),
      followUpEnviado: Boolean(anterior?.followUpEnviado),
      ultimaTriagemEm: anterior?.ultimaTriagemEm || null,
      createdAt: anterior?.createdAt || Date.now(),
      origem: isCriador ? "Site / Solicitação Criador" : "Site / Triagem Oficial"
    };

    // Remove registro anterior com mesmo telefone se houver, para manter atualizado
    const filtered = triagens.filter(t => t.fone !== phoneOnly && t.jid !== remoteJid);
    filtered.unshift(novoRegistro);
    salvarTriagens(filtered);

    infoLog(`[LeadCaptor] ✅ Nova triagem salva no Painel: ${parsed.nome} (${parsed.perfil} - ${parsed.cidade})`);
    return novoRegistro;
  }

  // 2. Se o cliente falar "Casal" ou "Solteira" durante a conversa
  const textLower = text.toLowerCase();
  if (textLower.includes("casal") || textLower.includes("solteira") || textLower.includes("solteiro")) {
    let perfilDetectado = "Casal Liberal";
    if (textLower.includes("solteira") || textLower.includes("mulher")) {
      perfilDetectado = "Mulher Solteira";
    } else if (textLower.includes("homem solteiro") || (textLower.includes("solteiro") && !textLower.includes("casal"))) {
      perfilDetectado = "Homem Solteiro";
    }

    const existe = triagens.find(t => t.jid === remoteJid || t.fone === phoneOnly);
    if (!existe) {
      const agora = new Date();
      const dataFormatada = `${agora.toLocaleDateString("pt-BR")} ${agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;

      const isSolt = perfilDetectado === "Homem Solteiro";
      const novoLead = {
        id: "t-" + Date.now(),
        data: dataFormatada,
        nome: `Cliente (${phoneOnly.slice(-4)})`,
        fone: phoneOnly,
        jid: remoteJid,
        perfil: perfilDetectado,
        cidade: "Identificando...",
        idade: "Não informada",
        experiencia: "Conversa no WhatsApp",
        referencia: "WhatsApp",
        valor: isSolt ? "R$ 97,00 (Passe Semestral)" : "Isento (Grátis)",
        status: isSolt ? "Aguardando Pagamento" : "Em Atendimento",
        createdAt: Date.now(),
        origem: "WhatsApp PV"
      };
      triagens.unshift(novoLead);
      salvarTriagens(triagens);
      infoLog(`[LeadCaptor] Lead identificado e salvo no Painel: ${phoneOnly} (${perfilDetectado})`);
      return novoLead;
    }
    if (!existe.jid) {
      existe.jid = remoteJid;
      salvarTriagens(triagens);
    }
    return existe;
  }

  return null;
}
