/**
 * Serviço de Monitoramento de Atividade nos Grupos e Regras de Conteúdo (+18)
 * 1. Conta mensagens enviadas por cada membro na semana e no mês para classificar como "Ativo" ou "Observador".
 * 2. Notifica no grupo quando mídias/fotos íntimas forem enviadas sem Visualização Única (1x),
 *    reforçando que o conteúdo explícito aberto deve ser postado no Telegram!
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import axios from "axios";
import { downloadMediaMessage } from "baileys";
import { infoLog, warningLog } from "../utils/logger.js";
import { lerContatosGrupos, salvarContatosGrupos } from "./groupMembersSaver.js";
import { getGeminiApiKey } from "./gemini.js";
import { addWarn, getWarnLimit } from "../utils/warnSystem.js";
import { ehGrupoClub, ehGrupoFutGamer } from "./futgamer.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ATIVIDADE_DB = path.resolve(__dirname, "../../database/atividade-membros.json");

/** Chaves de dia/semana/mês no fuso de Brasília (America/Sao_Paulo) */
export function chavesDataBR(hoje = new Date()) {
  const diaKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(hoje);
  const [ano, mes, dia] = diaKey.split("-").map(Number);
  const dataBR = new Date(Date.UTC(ano, mes - 1, dia));
  return {
    diaKey,
    semanaKey: `${ano}-W${getWeekNumber(dataBR)}`,
    mesKey: `${ano}-${mes}`,
  };
}

/**
 * Resumo efetivo da atividade: zera contadores de dia/semana vencidos
 * e recalcula Ativo/Observador na hora da leitura (sem depender do
 * status gravado, que só muda quando a pessoa manda mensagem).
 */
export function resumoAtividade(reg) {
  if (!reg) return { hoje: 0, semana: 0, total: 0, ativo: false };
  const { diaKey, semanaKey } = chavesDataBR();
  const hoje = reg.diaAtual === diaKey ? reg.mensagensDia || 0 : 0;
  const semana = reg.semanaAtual === semanaKey ? reg.mensagensSemana || 0 : 0;
  return {
    hoje,
    semana,
    total: reg.totalMensagens || 0,
    sequencia: reg.sequenciaDias || 0,
    ultimaMensagem: reg.ultimaMensagem || null,
    ativo: reg.ultimaMensagem
      ? Date.now() - new Date(reg.ultimaMensagem).getTime() <= 7 * 86400000
      : hoje >= 1 || semana >= 2,
    nivel: !reg.ultimaMensagem
      ? (hoje >= 1 || semana >= 2 ? "ativo" : "observador")
      : Date.now() - new Date(reg.ultimaMensagem).getTime() <= 3 * 86400000
        ? "ativo"
        : Date.now() - new Date(reg.ultimaMensagem).getTime() <= 7 * 86400000
          ? "meio-termo"
          : "observador",
  };
}

// Controle de alerta para não floodar o grupo
const alertaDebounceMap = new Map();

/**
 * Lê o histórico de atividade dos membros
 */
export function lerAtividadeMembros() {
  try {
    if (fs.existsSync(ATIVIDADE_DB)) {
      return JSON.parse(fs.readFileSync(ATIVIDADE_DB, "utf-8") || "{}");
    }
  } catch (_) {}
  return {};
}

/**
 * Salva a atividade dos membros
 */
export function salvarAtividadeMembros(data) {
  try {
    fs.writeFileSync(ATIVIDADE_DB, JSON.stringify(data, null, 2), "utf-8");
  } catch (_) {}
}

/**
 * Registra cada mensagem enviada por um membro em qualquer grupo
 * Atualiza o status de Ativo vs Observador automaticamente
 */
export function registrarAtividadeMensagem(webMessage) {
  try {
    const remoteJid = webMessage?.key?.remoteJid;
    if (!remoteJid || !remoteJid.endsWith("@g.us")) return;
    // Atividade/patente do Club não conta mensagem de sala FutGamer
    // (namespace próprio em futgamer-atividade.json).
    if (ehGrupoFutGamer(remoteJid)) return;

    const rawParticipant = webMessage?.key?.participant || remoteJid;
    const fone = rawParticipant.split("@")[0].replace(/[^0-9]/g, "");
    if (!fone) return;

    const atividade = lerAtividadeMembros();
    const hoje = new Date();
    const { diaKey, semanaKey, mesKey } = chavesDataBR(hoje);

    if (!atividade[fone]) {
      atividade[fone] = {
        fone: fone,
        nome: webMessage.pushName || `Membro (${fone.slice(-4)})`,
        totalMensagens: 0,
        mensagensDia: 0,
        mensagensSemana: 0,
        mensagensMes: 0,
        ultimaMensagem: hoje.toISOString(),
        diaAtual: diaKey,
        semanaAtual: semanaKey,
        mesAtual: mesKey,
        statusClassificado: "observador"
      };
    }

    const reg = atividade[fone];

    // Reinicia contadores caso tenha mudado de dia, semana ou mês
    if (reg.diaAtual !== diaKey) {
      const ontem = new Date(hoje.getTime() - 86400000);
      const { diaKey: ontemKey } = chavesDataBR(ontem);
      reg.sequenciaDias = reg.diaAtual === ontemKey ? (reg.sequenciaDias || 1) + 1 : 1;
      reg.diaAtual = diaKey;
      reg.mensagensDia = 0;
    }
    if (!reg.sequenciaDias) reg.sequenciaDias = 1;
    if (reg.semanaAtual !== semanaKey) {
      reg.semanaAtual = semanaKey;
      reg.mensagensSemana = 0;
    }
    if (reg.mesAtual !== mesKey) {
      reg.mesAtual = mesKey;
      reg.mensagensMes = 0;
    }

    reg.totalMensagens += 1;
    reg.mensagensDia += 1;
    reg.mensagensSemana += 1;
    reg.mensagensMes += 1;
    reg.ultimaMensagem = hoje.toISOString();
    if (webMessage.pushName) reg.nome = webMessage.pushName;

    // Regra de Classificação:
    // Se mandou 1+ mensagem hoje ou 2+ na semana: ATIVO PARTICIPATIVO!
    // Se mandou menos, é classificado como OBSERVADOR.
    if (reg.mensagensDia >= 1 || reg.mensagensSemana >= 2) {
      reg.statusClassificado = "ativo";
    } else {
      reg.statusClassificado = "observador";
    }

    salvarAtividadeMembros(atividade);

    // Sincroniza também no cadastro de membros dos grupos
    const contatos = lerContatosGrupos();
    const idx = contatos.findIndex(c => c.fone === fone);
    if (idx !== -1) {
      contatos[idx].statusModo = reg.statusClassificado;
      contatos[idx].mensagensDia = reg.mensagensDia;
      contatos[idx].mensagensSemana = reg.mensagensSemana;
      contatos[idx].mensagensMes = reg.mensagensMes;
      salvarContatosGrupos(contatos, { syncRemote: false });
    }
  } catch (err) {
    infoLog(`[ActivityTracker] Erro ao registrar atividade: ${err.message}`);
  }
}

const bonusCooldownMap = new Map();
const BONUS_COOLDOWN_DEFAULT_MS = 3 * 60 * 1000;

/**
 * Soma pontos bônus de engajamento (ex.: !confissao, jogos do grupo) no Ranking semanal,
 * com cooldown por usuário para evitar farm de spam.
 */
export function registrarBonusEngajamento(
  userJidOrPhone,
  pontos = 3,
  pushName = "",
  { cooldownMs = BONUS_COOLDOWN_DEFAULT_MS } = {},
) {
  try {
    const fone = String(userJidOrPhone || "").split("@")[0].replace(/[^0-9]/g, "");
    const pts = Math.max(1, Math.min(20, Number(pontos) || 0));
    if (!fone || !pts) return false;

    const nowMs = Date.now();
    const lastBonus = bonusCooldownMap.get(fone) || 0;
    if (cooldownMs > 0 && nowMs - lastBonus < cooldownMs) {
      return false;
    }
    bonusCooldownMap.set(fone, nowMs);

    const atividade = lerAtividadeMembros();
    const hoje = new Date(nowMs);
    const { diaKey, semanaKey, mesKey } = chavesDataBR(hoje);

    if (!atividade[fone]) {
      atividade[fone] = {
        fone,
        nome: pushName || `Membro (${fone.slice(-4)})`,
        totalMensagens: 0,
        mensagensDia: 0,
        mensagensSemana: 0,
        mensagensMes: 0,
        bonusSemana: 0,
        ultimaMensagem: hoje.toISOString(),
        diaAtual: diaKey,
        semanaAtual: semanaKey,
        mesAtual: mesKey,
        statusClassificado: "ativo",
      };
    }

    const reg = atividade[fone];
    if (reg.diaAtual !== diaKey) {
      const ontem = new Date(hoje.getTime() - 86400000);
      const { diaKey: ontemKey } = chavesDataBR(ontem);
      reg.sequenciaDias = reg.diaAtual === ontemKey ? (reg.sequenciaDias || 1) + 1 : 1;
      reg.diaAtual = diaKey;
      reg.mensagensDia = 0;
    }
    if (!reg.sequenciaDias) reg.sequenciaDias = 1;
    if (reg.semanaAtual !== semanaKey) {
      reg.semanaAtual = semanaKey;
      reg.mensagensSemana = 0;
      reg.bonusSemana = 0;
    }
    if (reg.mesAtual !== mesKey) {
      reg.mesAtual = mesKey;
      reg.mensagensMes = 0;
    }

    reg.totalMensagens += pts;
    reg.mensagensSemana += pts;
    reg.mensagensMes += pts;
    reg.bonusSemana = (Number(reg.bonusSemana) || 0) + pts;
    reg.ultimaMensagem = hoje.toISOString();
    reg.statusClassificado = "ativo";
    if (pushName) reg.nome = pushName;

    salvarAtividadeMembros(atividade);
    return true;
  } catch (err) {
    infoLog(`[ActivityTracker] Erro ao registrar bônus: ${err.message}`);
    return false;
  }
}

async function getMediaBufferForModeration(webMessage) {
  const message = webMessage?.message;
  const thumb = message?.imageMessage?.jpegThumbnail || message?.videoMessage?.jpegThumbnail;
  if (thumb && thumb.length > 0) {
    return Buffer.from(thumb);
  }

  if (message?.imageMessage) {
    try {
      const buffer = await downloadMediaMessage(webMessage, "buffer", {});
      if (buffer && buffer.length > 0) {
        return buffer;
      }
    } catch (_) {}
  }

  return null;
}

function parseNsfwVisionReply(raw) {
  const match = String(raw || "").match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]);
      return parsed?.nsfw === true;
    } catch (_) {}
  }
  return /"nsfw"\s*:\s*true/i.test(String(raw || ""));
}

async function isNsfwVisualContent(webMessage) {
  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = getGeminiApiKey();
  if (!groqKey && !geminiKey) return false;

  const buffer = await getMediaBufferForModeration(webMessage);
  if (!buffer) return false;

  const base64Img = buffer.toString("base64");
  const visionPrompt =
    'Analise esta imagem com rigor. Responda APENAS um JSON válido: {"nsfw": true} ou {"nsfw": false}. Marque true SOMENTE se houver nudez explícita real: genitália exposta, seios femininos totalmente expostos ou ato sexual explícito. Homens sem camisa, selfies de rosto ou tronco, fotos de praia, piscina, biquíni, academia, roupas íntimas sem nudez explícita, memes, textos ou paisagens DEVEM retornar {"nsfw": false}. Em caso de dúvida, retorne {"nsfw": false}.';

  const visionMessages = [
    {
      role: "user",
      content: [
        { type: "text", text: visionPrompt },
        {
          type: "image_url",
          image_url: {
            url: `data:image/jpeg;base64,${base64Img}`,
            detail: "low",
          },
        },
      ],
    },
  ];

  // 1. Tenta Groq Vision primeiro (rápido e gratuito na cota ativa)
  if (groqKey) {
    try {
      const res = await axios.post(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          model: process.env.NSFW_GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct",
          temperature: 0,
          max_tokens: 40,
          messages: visionMessages,
        },
        {
          headers: {
            Authorization: `Bearer ${groqKey}`,
            "Content-Type": "application/json",
          },
          timeout: 12000,
        },
      );
      return parseNsfwVisionReply(res.data?.choices?.[0]?.message?.content);
    } catch (err) {
      infoLog(`[ViewOnceCheck] Groq Vision falhou (${err.message}), tentando fallback...`);
    }
  }

  // 2. Fallback Gemini Vision (gratuito com a chave já configurada)
  if (!geminiKey) {
    return false;
  }

  try {
    const geminiModel = encodeURIComponent(process.env.NSFW_GEMINI_VISION_MODEL || "gemini-2.5-flash-lite");
    const res = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`,
      {
        contents: [
          {
            parts: [
              { text: visionPrompt },
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: base64Img,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 40,
        },
      },
      {
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiKey,
        },
        timeout: 12000,
      },
    );

    const rawText = (res.data?.candidates?.[0]?.content?.parts || [])
      .map((p) => p?.text || "")
      .join("\n");
    return parseNsfwVisionReply(rawText);
  } catch (err) {
    infoLog(`[ViewOnceCheck] Falha na verificação visual +18 (ignorando para evitar falso positivo): ${err.message}`);
    return false;
  }
}

/**
 * Notifica se enviar imagem ou vídeo íntimo (+18) sem ser visualização única
 */
export async function verificarRegraVisualizacaoUnica(socket, webMessage) {
  try {
    const remoteJid = webMessage?.key?.remoteJid;
    if (!remoteJid || !remoteJid.endsWith("@g.us")) return;
    // Regra de visualização única/+18 é do Club: só em grupo oficial do
    // Club, nunca em sala FutGamer nem em grupo desconhecido.
    if (!ehGrupoClub(remoteJid)) return;

    // Ignora mensagens enviadas pelo próprio bot
    if (webMessage.key.fromMe) return;

    const message = webMessage.message;
    if (!message) return;

    // Verifica se tem imagem ou vídeo
    const hasImage = !!message.imageMessage;
    const hasVideo = !!message.videoMessage;
    const isViewOnce = !!(
      message.imageMessage?.viewOnce ||
      message.videoMessage?.viewOnce ||
      message.viewOnceMessage ||
      message.viewOnceMessageV2
    );

    // Se é mídia (foto/vídeo) mas NÃO é visualização única
    if ((hasImage || hasVideo) && !isViewOnce) {
      // Debounce de 5 minutos por grupo antes mesmo de gastar chamada de visão
      const agora = Date.now();
      const ultimoAlerta = alertaDebounceMap.get(remoteJid) || 0;
      if (agora - ultimoAlerta < 5 * 60 * 1000) {
        return; // Já alertou recentemente neste grupo
      }

      const isNsfw = await isNsfwVisualContent(webMessage);
      if (!isNsfw) {
        return;
      }

      const participant = webMessage.key.participant || remoteJid;
      const fone = participant.split("@")[0].replace(/[^0-9]/g, "");
      alertaDebounceMap.set(remoteJid, agora);

      warningLog(`[Alerta Regra +18] Mídia íntima (+18) detectada sem visualização única no grupo ${remoteJid} por +${fone}!`);

      // Registra a advertência no sistema oficial de warns
      const motivo = "Envio de mídia íntima (+18) fora do modo visualização única (1x)";
      const warnCount = addWarn(remoteJid, participant, motivo);
      const limit = getWarnLimit(remoteJid);

      let textoAlerta =
        `⚠️ *REGRA DE SEGURANÇA & ADVERTÊNCIA (+18) - CLUB CASALZAUM* ⚠️\n\n` +
        `Olá @${fone}! Aqui no WhatsApp, fotos e vídeos íntimos devem ser enviados *OBRIGATORIAMENTE em MODO VISUALIZAÇÃO ÚNICA (1x)* para preservar o sigilo e segurança do grupo.\n\n` +
        `🚨 *Advertência aplicada:* ${warnCount}/${limit}\n` +
        `_(Com ${limit} advertências, o membro é banido automaticamente do grupo!)_\n\n` +
        `🔞 *QUER POSTAR E ASSISTIR CONTEÚDOS ABERTOS SEM CENSURA?*\n` +
        `Todo o nosso acervo completo e trocas livres de mídias acontecem na nossa comunidade no *Telegram*:\n` +
        `👉 *Acesse o Telegram VIP:* https://t.me/+mRdx7YbjWwk5ZGVh\n\n` +
        `_Vamos manter o grupo seguro e no sigilo!_ 🥂✨`;

      if (warnCount >= limit) {
        textoAlerta += `\n\n❌ *LIMITE DE ADVERTÊNCIAS ATINGIDO (${warnCount}/${limit}).*\nO membro @${fone} foi removido do grupo por segurança.`;
      }

      await socket.sendMessage(remoteJid, {
        text: textoAlerta,
        mentions: [participant]
      });

      // Se atingiu o limite de 3 advertências, remove do grupo (BAN)
      if (warnCount >= limit) {
        try {
          await socket.groupParticipantsUpdate(remoteJid, [participant], "remove");
          warningLog(`[BAN +18] Membro +${fone} removido do grupo ${remoteJid} após atingir ${warnCount}/${limit} advertências.`);
        } catch (removeErr) {
          infoLog(`[BAN +18] Falha ao remover membro (verifique se o bot é admin): ${removeErr.message}`);
        }
      }
    }
  } catch (err) {
    infoLog(`[ViewOnceCheck] Erro ao verificar regra de mídia: ${err.message}`);
  }
}

function getWeekNumber(d) {
  d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}
