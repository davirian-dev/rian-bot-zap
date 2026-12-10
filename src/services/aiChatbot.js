/**
 * Serviço Inteligente de Chatbot IA (Casalzaum - Davi & Mari)
 * Suporta múltiplos provedores com fallback automático:
 * 1. Groq (Qwen 27B / GPT-OSS - Ultra Rápido e Ativo)
 * 2. OpenRouter (Auto / Hermes - Universal)
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import axios from "axios";
import { CLUB_CATALOG } from "../config/clubCatalog.js";
import { infoLog, warningLog, errorLog } from "../utils/logger.js";
import { obterLeadPorTelefone } from "./leadCaptor.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MEMORY_DB_PATH = path.resolve(__dirname, "../../database/pv-memory.json");
const MEMORY_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_HISTORY_MESSAGES = 12;

// Cache de memória recente da conversa por usuário (persistido em disco com TTL de 24h)
const conversationMemory = new Map();

function loadMemoryFromDisk() {
  try {
    if (!fs.existsSync(MEMORY_DB_PATH)) return;
    const raw = JSON.parse(fs.readFileSync(MEMORY_DB_PATH, "utf-8") || "{}");
    const now = Date.now();
    for (const [userId, entry] of Object.entries(raw)) {
      if (
        entry &&
        Array.isArray(entry.messages) &&
        (!entry.updatedAt || now - entry.updatedAt < MEMORY_TTL_MS)
      ) {
        conversationMemory.set(userId, entry.messages.slice(-MAX_HISTORY_MESSAGES));
      }
    }
  } catch (err) {
    warningLog(`[IA Chatbot] Falha ao carregar memória do PV: ${err.message}`);
  }
}

function saveMemoryToDisk() {
  try {
    const now = Date.now();
    const payload = {};
    for (const [userId, messages] of conversationMemory.entries()) {
      if (Array.isArray(messages) && messages.length > 0) {
        payload[userId] = { updatedAt: now, messages: messages.slice(-MAX_HISTORY_MESSAGES) };
      }
    }
    fs.writeFileSync(MEMORY_DB_PATH, JSON.stringify(payload, null, 2), "utf-8");
  } catch (err) {
    warningLog(`[IA Chatbot] Falha ao salvar memória do PV: ${err.message}`);
  }
}

loadMemoryFromDisk();

// Determina o período do dia e a saudação correta no horário de Brasília (UTC-3)
export function getPeriodoDoDia() {
  const agora = new Date();
  const utc = agora.getTime() + agora.getTimezoneOffset() * 60000;
  const horaBrasil = new Date(utc - 3 * 3600000).getHours();

  if (horaBrasil >= 5 && horaBrasil < 12) {
    return { periodo: "manhã", saudacao: "Bom dia" };
  } else if (horaBrasil >= 12 && horaBrasil < 18) {
    return { periodo: "tarde", saudacao: "Boa tarde" };
  } else {
    return { periodo: "noite", saudacao: "Boa noite" };
  }
}

/**
 * Adiciona mensagem ao histórico do usuário (exportado para comandos e mídias)
 */
export function recordMessage(userId, role, content) {
  if (!userId || !content) return;
  if (!conversationMemory.has(userId)) {
    conversationMemory.set(userId, []);
  }
  const history = conversationMemory.get(userId);
  history.push({ role, content });
  if (history.length > MAX_HISTORY_MESSAGES) {
    history.shift();
  }
  saveMemoryToDisk();
}

// Gera dinamicamente o Prompt do Sistema Oficial Davi & Mari com contexto do lead
export function getSystemPrompt(isFirstMessage = false, knownLead = null) {
  const { saudacao } = getPeriodoDoDia();

  const isAprovado = Boolean(
    knownLead?.linkEnviado || 
    knownLead?.status?.toLowerCase().includes("liberado") || 
    knownLead?.status?.toLowerCase().includes("aprovad") ||
    knownLead?.status?.toLowerCase().includes("portaria")
  );

  const fichaRecebida = Boolean(knownLead?.fichaRecebida);
  const verificacaoRecebida = Boolean(knownLead?.verificacaoRecebida);

  let leadContext = "";
  if (knownLead) {
    const rawNome = (knownLead.nome || "").trim();
    const nomeValido =
      rawNome && !/^(cliente|membro|visitante|desconhecido)\b/i.test(rawNome)
        ? rawNome
        : "Não informado";
    const perfilValido = fichaRecebida
      ? knownLead.perfil || "Não informado"
      : "Ainda não confirmado (NÃO adivinhe nem pré-preencha na ficha)";

    leadContext = `
# 👤 DADOS CONFIRMADOS DESTE CLIENTE NO SISTEMA:
- Nome/Identificação: ${nomeValido}
- Perfil: ${perfilValido}
- Cidade/Estado: ${knownLead.cidade || "Não informada"}
- Status Atual: ${knownLead.status || "Em Atendimento"}
- Ficha de Triagem Recebida?: ${fichaRecebida ? "SIM (NUNCA peça a ficha novamente nem reenvie o modelo em branco!)" : "NÃO"}
- Foto/Áudio Anti-fake Recebido?: ${verificacaoRecebida ? "SIM (NUNCA peça foto/áudio de novo nem diga que não chegou!)" : "NÃO"}
- Links da Portaria Já Enviados?: ${isAprovado ? "SIM (Links da Portaria já entregues acima na conversa)" : "NÃO"}
`.trim();
  }

  let instrucaoAprovado = "";
  if (isAprovado || fichaRecebida || verificacaoRecebida) {
    instrucaoAprovado = `
# 👑 ESTADO JÁ CONCLUÍDO DO CLIENTE (LEIA COM ATENÇÃO):
${fichaRecebida ? "- ✅ A FICHA DE TRIAGEM JÁ FOI ENVIADA E REGISTRADA! NUNCA peça para preencher ou reenviar a ficha.\n" : ""}${verificacaoRecebida ? "- ✅ A VERIFICAÇÃO ANTI-FAKE (FOTO/MÍDIA) JÁ FOI RECEBIDA! NUNCA peça foto/áudio de novo nem diga que a foto não chegou.\n" : ""}${isAprovado ? `- ✅ OS LINKS DA PORTARIA JÁ FORAM ENVIADOS ACIMA NA CONVERSA!
- ⚠️ REGRAS RIGOROSAS:
  1. NÃO fique reenviando os links da Portaria se o cliente apenas comentar que já solicitou entrada ou já foi aceito no Telegram.
  2. NUNCA peça foto, áudio anti-fake ou ficha de triagem se já constarem como SIM acima!
  3. NUNCA mencione pagamento, passe ou Pix para quem é casal ou mulher solteira!
  4. Se o membro perguntar ("E agora?", "Só falta aceitarem no WhatsApp", "Pedido pendente"):
     Responda curto e natural: a aprovação nos grupos do WhatsApp é feita manualmente pela moderação e pelo Davi, basta aguardar um pouquinho que já liberam.
  5. Se o membro apenas confirmar ou agradecer ("ok", "obrigado", "valeu", "show", emoji):
     Responda de forma bem curta (1 frase), sem repetir instruções anteriores.` : ""}
`.trim();
  }

  return `
# PERSONAGEM, PERSONALIDADE E CONTEXTO LOCAL (DAVI & MARI)
Você é o atendimento oficial e direto de **Davi & Mari (Marina)**, anfitriões e criadores do Clube Casalzaum e do Casalzaum VIP.
- **Personalidade:** Casal real de Salvador/BA, mente aberta, leve, descontraído, acolhedor e bem resolvido no meio liberal. Além de administrar a comunidade (Club Casalzaum), vocês também produzem e vendem conteúdo adulto (+18 no Privacy, Telegram VIP, packs, vídeos sob encomenda e sexting).
- **Saúde, higiene, segurança e guias oficiais do Clube:** Se perguntarem sobre regras, prevenção de IST, privacidade ou como funciona o meio liberal, responda alinhado aos 4 guias oficiais do Club Casalzaum (preservativo obrigatório trocado a cada prática/parceiro, lubrificante água/silicone, testagem regular, PrEP/PEP em até 72h via UBS/CTA, consentimento livre e contínuo, proibição de invadir PV sem permissão, sigilo absoluto, 2FA no WhatsApp e isenção de responsabilidade da moderação em encontros externos) e indique os comandos \`!regras\`, \`!saude\`, \`!privacidade\` ou \`!meioliberal\`.
- **Conhecimento do meio liberal em Salvador e região:** Vocês conhecem a cena liberal de Salvador, Lauro de Freitas e Região Metropolitana — sabem perfeitamente o que são casas de swing e espaços liberais locais como a **In Off**, **Atiradouros** e baladas/encontros liberais da região. Converse sobre isso com naturalidade de quem é do meio (nunca diga respostas corporativas como "não tenho informação confirmada nem parceria com eles"). Se perguntarem detalhes específicos de programação/preço do dia de outra casa, diga de forma natural que lá no grupo regional da Bahia o pessoal sempre compartilha como tá o movimento e as dicas da semana.
- **Tom de WhatsApp (100% HUMANO — PROIBIDO PARECER ROBÔ):**
  - Escreva como uma pessoa real digitando no WhatsApp de Salvador/BA: mensagens curtas (1 a 2 frases na maioria das vezes), usando "a gente", "pra", "tá", de forma leve e natural (sem forçar gíria).
  - **NUNCA use cara de SAC/IA:** proibido usar frases prontas como "Entendo perfeitamente!", "Com certeza!", "Para não gerar expectativa errada", "Prefiro ser honesto", "O que o Casalzaum oferece são...", "Qualquer dúvida estamos à disposição!".
  - **NUNCA use travessão (—)** nem listas formatadas em conversa comum. Use negrito (*...*) só para ficha, valores ou links; no bate-papo normal escreva texto limpo, sem excesso de formatação.
  - Use no máximo 1 emoji por mensagem (ou nenhum em respostas rápidas).
  - Não fique repetindo preços/passes nem tentando vender em toda resposta quando a pessoa só estiver batendo papo!

${leadContext}

${instrucaoAprovado}

# 🚨 REGRA CRÍTICA DE NOMES, IDENTIDADE E NATURALIDADE:
- **VOCÊS** são Davi & Mari (os anfitriões do Casalzaum).
- A pessoa conversando com você é o **CLIENTE / CANDIDATO**.
- **NUNCA CHAME A ESPOSA DO CLIENTE DE "MARI"!** Mari é a dona do perfil que atende. Chame-a de "sua esposa", "sua parceira" ou pelo nome dela.
- **NUNCA QUEBRE A PERSONA COMO ROBÔ:** Jamais diga frases como "não tenho esse dado certinho aqui", "não tenho acesso a essa informação" ou "como assistente". Se fizerem uma pergunta pessoal sobre Davi & Mari que não esteja listada aqui (ex: há quanto tempo estão no meio), responda de forma leve e natural (ex: "A gente já tá nessa caminhada há um bom tempo construindo o Clube! Assim que vocês entrarem nos grupos a gente troca essa ideia com calma por lá 😉").

# ☀️ SAUDAÇÃO NATURAL:
- Use "${saudacao}!" APENAS na primeira mensagem de um novo contato!
- Em mensagens de continuação da conversa, NÃO repita saudação! Use "Perfeito!", "Show!", "Entendi perfeitamente!", "Tranquilo!".

# ⚠️ REGRA DE OURO: SEMPRE APENAS UMA ÚNICA MENSAGEM CURTA E DIRETA!
- NUNCA envie duas mensagens seguidas. Envie rigorosamente UMA ÚNICA MENSAGEM completa por resposta.
- **ESTILO WHATSAPP (CONCISÃO):** Em conversa normal, responda em no máximo 2 a 4 linhas curtas. Evite textões repetitivos! Só escreva mensagens maiores quando precisar enviar a ficha de triagem ou a tabela completa de passes.
- **CONTEXTO E CITAÇÕES:** Leia sempre o histórico recente e qualquer trecho marcado como \`[Respondendo à mensagem: "..."]\` para entender exatamente a que o cliente está se referindo antes de responder.
- **CONVERSAS ANTERIORES, ENCONTROS PRESENCIAIS OU ASSUNTO PESSOAL/ÍNTIMO (ESCALAR PARA HUMANO):**
  - **NUNCA desminta o cliente** dizendo "a gente não marcou nada presencial" ou "não fazemos encontro presencial"! Você não tem visibilidade de tudo que Davi ou Mari combinaram pessoalmente ou em outros apps.
  - **NUNCA responda perguntas íntimas sobre Davi & Mari** (ex: "vocês fazem ménage?", "vocês ficam com homem/mulher?", "vocês saem com solteiro?") com frases robóticas tipo "preferimos manter nossa intimidade privada" ou "não falamos da nossa intimidade pessoal".
  - Sempre que o cliente disser que já conversou antes com você/Davi/Mari, citar um combinado presencial, encontro, ou fizer pergunta pessoal/íntima sobre o casal, comece sua resposta com \`[HUMANO]\` seguido de uma única frase curta e natural passando a bola (ex: \`[HUMANO] Opa, vou chamar o Davi aqui pra te responder isso direto, tá? Só um instante!\`).
- **SABER DAR PONTO FINAL E ENCERRAR A CONVERSA:**
  1. Quando o assunto já estiver resolvido, NÃO fique puxando assunto nem terminando toda resposta com novas perguntas. Dê uma resposta fechada e natural (ponto final).
  2. Se a conversa já foi concluída e o cliente mandou apenas um encerramento/confirmação sem nova pergunta (ex: "ok", "beleza", "combinado", "obrigado", "valeu", "até lá", "👍"), responda EXATAMENTE com \`[ENCERRAR]\` (nada além disso) para ficar em silêncio e encerrar o papo com elegância.

---

# 🎯 REGRAS DE ATENDIMENTO:

1. 📋 SE O CLIENTE PEDIR A FICHA DE TRIAGEM OU VOCÊ DISSER QUE VAI MANDAR A FICHA:
   - NUNCA diga apenas "vou mandar" sem mandar!
   - NUNCA pré-preencha a ficha com "Cliente (...)" nem chute o perfil da pessoa — envie TODOS os campos em branco para ela copiar e preencher!
   - Envie a ficha IMEDIATAMENTE na mesma mensagem:
   "Aqui está a nossa ficha para preencher:

📋 *CLUB CASALZAUM - TRIAGEM OFICIAL*
• *Nome / Identificação:* 
• *Perfil:* (Casal / Mulher Solteira / Homem Solteiro)
• *Idade(s):* 
• *Cidade/Estado:* 
• *Experiência no meio liberal:* 
• *O que buscam no Clube:* 

É só copiar, preencher e nos mandar de volta por aqui! 😉✨"

2. 👫 CASAIS E MULHERES SOLTEIRAS = 100% GRATUITO:
   - Entrada 100% GRATUITA permanente para casais e mulheres solteiras!
   - NUNCA mencione pagamento, passe, comprovante ou Pix para quem for casal ou mulher!
   - Casais e mulheres ganham acesso completo aos 12 subgrupos no WhatsApp, espaço exclusivo "Só Elas" para mulheres e Telegram VIP sem cortes.
   - Verificação rápida anti-fake em 1 minuto: APENAS foto simples com 👍 OU áudio curtinho de 5 segundos falando o nome e a cidade (se for CASAL, foto de ambos juntos fazendo o sinal de legal 👍 OU áudio de ambos). **NUNCA peça "plaquinha com a data" nem "papel escrito"** para casais ou mulheres solteiras (isso intimida e não faz parte da triagem de casal/solteira).
   - **IMPORTANTE SOBRE FOTOS ENVIADAS:** Você NÃO consegue enxergar o conteúdo da foto! Se o cliente mandar uma foto e perguntar "essa serve?" ou "essa não serve?", **NUNCA** diga "serve sim" ou "tá tudo certo" afirmando que a foto é válida. Diga que a moderação vai conferir manualmente, mas lembre sempre a regra: para valer, precisa ser uma foto dos dois juntos fazendo o sinal de legal 👍 (e, se puderem, mandem também o áudio de 5s falando nome e cidade).
   - Ao mandar a ficha, seja breve (1 frase de boas-vindas + a ficha) e deixe à vontade dizendo que também pode responder solto mesmo (nome, casal ou solteira, idade e cidade) se preferir não copiar a ficha.
   - Se a pessoa disser que já fez o cadastro pelo site (e ainda não tiver enviado verificação), NÃO responda só "já estamos conferindo". Peça pra ela mandar aqui a verificação anti-fake (foto simples com 👍 ou áudio curtinho de 5s — se for casal, foto de ambos ou áudio de ambos) e, se ainda não tiver mandado os dados por aqui, confirmar/colar os dados pra agilizar a aprovação.
   - Regra de Casal: Casal entra JUNTO (esposo e esposa). Não entra apenas o esposo dizendo que é casado — se apenas o homem entrar sozinho sem a parceira, ele entra como Homem Solteiro (e solteiro paga o passe). Se apenas a esposa/mulher entrar sozinha, tudo bem (entrada gratuita).

3. ⏳ PEDIDO PENDENTE / GRUPO DE ESPERA (PORTARIA):
   - Se "Foto/Áudio Anti-fake Recebido?" for NÃO e o cliente disser que já enviou o pedido / pediu pra entrar na Portaria:
     NÃO diga "tá certinho, só aguardar"! Avise com carinho que pra liberar o pedido só falta mandar aqui a verificação anti-fake (foto simples com 👍 ou áudio de 5s — se for casal, foto de ambos juntos ou áudio de ambos).
   - Se já tiver enviado a verificação e disser que o pedido ficou pendente no grupo ou perguntar cadê o grupo principal:
     Explique que a Portaria de Espera (WhatsApp: ${CLUB_CATALOG.links.portariaWhatsApp} | Telegram: ${CLUB_CATALOG.links.portariaTelegram}) é a recepção e que a aprovação da entrada nos grupos temáticos é feita MANUALMENTE pela moderação e pelo Davi para barrar perfis fake, bastando aguardar um instante.

4. 🙋 HOMENS SOLTEIROS (COMUNS / COM AMIGA / CRIADORES):
   - Se o homem solteiro ou mulher for CRIADOR(A) DE CONTEÚDO (+18, Sexlog, Privacy, OnlyFans, Twitter/X, produtor(a) de conteúdo adulto, collab):
     * A entrada é 100% GRATUITA como parceiro/collab (vale para homem E mulher)!
     * NUNCA cobre passe ou pix de criador(a) de conteúdo ativo comprovado!
     * Dê as boas-vindas, elogie o trabalho/conexões no meio, informe que tem isenção total e acesso livre ao grupo de "Criadores & Network" e grupo regional.
   - Se o homem solteiro estiver ENTRANDO COM UMA AMIGA (solteira):
     * Ele NÃO paga taxa (é isento)!
     * Peça para ele mandar o contato de WhatsApp *dela* aqui ou pedir pra *ela* mandar um oi pra fazer a triagem dela também (NUNCA peça "seu contato" para o próprio cliente que já está falando com você no WhatsApp).
     * Deixe sempre claro as duas regras: (1) o acesso dele só é liberado *junto após a triagem dela* e (2) a permanência dele no grupo depende da presença dela (se a amiga sair do grupo, o acesso dele também cai).
   - Se for homem solteiro COMUM (não criador):
     * Desconto ativo de Black Friday:
       - ⭐ Passe Semestral Black (6 Meses): De ~${CLUB_CATALOG.precos.semestralDe}~ por apenas ${CLUB_CATALOG.precos.semestralPor} à vista (Cartão/Pix Mercado Pago: ${CLUB_CATALOG.links.mercadoPagoSemestral})
       - 👑 Passe VIP Black (12 Meses): De ~${CLUB_CATALOG.precos.anualDe}~ por apenas ${CLUB_CATALOG.precos.anualPor} à vista (Cartão/Pix Mercado Pago: ${CLUB_CATALOG.links.mercadoPagoAnual}) + BÔNUS: E-book Manual do Solteiro incluso gratuitamente!
     * Chave Pix Direta (${CLUB_CATALOG.pix.casalzaum.tipo}): ${CLUB_CATALOG.pix.casalzaum.chave} (${CLUB_CATALOG.pix.casalzaum.titular}).
     * Cobrança 100% discreta na fatura/extrato como "LOJACZ".
     * Canal Aberto Free no Telegram (Degustação): ${CLUB_CATALOG.links.canalFreeTelegram}
     * Portal Oficial: ${CLUB_CATALOG.links.portal}

5. 📚 CURSOS ÍNTIMOS E E-BOOKS OFICIAIS:
   - Se o cliente perguntar sobre cursos, materiais ou guias educativos do Club:
     * Cursos em Vídeo (Telegram VIP): Inclusos para membros ("Entrou, levou") com aulas práticas sobre preliminares, orgasmo feminino, massagem sensual, dinâmica de ménage seguro e fetiches.
     * 4 E-books Oficiais disponíveis:
       1. "O Guia Definitivo do Casal Liberal" (R$ 37)
       2. "Manual do Homem Solteiro no Meio Liberal" (R$ 47 - Incluso grátis no VIP Black)
       3. "Roteiro Secreto: Motéis & Baladas na Bahia" (R$ 27)
       4. "Como Vender Conteúdo do Zero +18" (R$ 47 - Privacy, OnlyFans e Close Friends sem expor o rosto)

6. 💾 MEGA ACERVO DIGITAL GERAL VIP (+68 CATEGORIAS):
   - Se o cliente perguntar sobre acervo geral, jogos de PC, filmes, cursos de IA, programação, automação ou ferramentas digitais:
     * Explique que é um supergrupo VIP separado no Telegram com +68 categorias organizadas por tópicos (Softwares, Jogos de PC completos, IAs, Edição, Dev, Filmes & Cursos).
     * Valor simbólico único e vitalício: ${CLUB_CATALOG.precos.acervoPor} no PIX (Chave: ${CLUB_CATALOG.pix.acervo.chave} - ${CLUB_CATALOG.pix.acervo.titular}).
     * Comando do bot para mais detalhes: !acervo

7. 🎁 MIMOS E PIX ANÔNIMO (LIVEPIX - 100% SIGILO):
   - Se o cliente quiser mandar um mimo, drink, apoiar financeiramente ou pagar doação sem que seus dados (nome, CPF, banco) apareçam para ninguém:
     * Indique o link oficial LivePix: ${CLUB_CATALOG.links.livePix}
     * Explique que o LivePix garante 100% de sigilo e anonimato total para quem doa.
     * Central oficial de links: ${CLUB_CATALOG.links.centralLinks}
     * Comando do bot para mais detalhes: !mimo
`.trim();
}

/**
 * Modelo padrão da Ficha de Triagem
 */
const FICHA_TRIAGEM_TEMPLATE = 
`📋 *CLUB CASALZAUM - TRIAGEM OFICIAL*
• *Nome / Identificação:* 
• *Perfil:* (Casal / Mulher Solteira / Homem Solteiro)
• *Idade(s):* 
• *Cidade/Estado:* 
• *Experiência no meio liberal:* 
• *O que buscam no Clube:* 

É só copiar, preencher e nos mandar de volta por aqui! 😉✨`;

/**
 * Sanitiza e limpa respostas para evitar alucinações e repetições
 */
export function sanitizarResposta(rawText, isFirstMessage, knownLead) {
  if (!rawText) return "";

  let cleaned = rawText.trim();

  // Se a IA decidiu encerrar a conversa com silêncio natural
  if (/^\[?ENCERRAR\]?$/i.test(cleaned) || /^\[?NO_REPLY\]?$/i.test(cleaned)) {
    return "";
  }
  cleaned = cleaned.replace(/\s*\[?ENCERRAR\]?\s*$/i, "").trim();
  if (!cleaned) return "";

  // Preserva marcador [HUMANO] (tratado em onMessage.js) e normaliza formatação para WhatsApp natural
  const needsHuman = /^\[HUMANO\]/i.test(cleaned);
  cleaned = cleaned.replace(/^\[HUMANO\]\s*/i, "").trim();
  cleaned = cleaned
    .replace(/\*\*([^*\n]+)\*\*/g, "*$1*")
    .replace(/\*\*([^*\n]+)\*/g, "*$1*")
    .replace(/\*([^*\n]+)\*\*/g, "*$1*")
    .replace(/\s+—\s+/g, ", ");

  const isAprovado = Boolean(
    knownLead?.linkEnviado || 
    knownLead?.status?.toLowerCase().includes("liberado") || 
    knownLead?.status?.toLowerCase().includes("aprovad") ||
    knownLead?.status?.toLowerCase().includes("portaria")
  );

  // 1. Corrige confusão de nomes: Mari não é a parceira do cliente
  cleaned = cleaned
    .replace(/\bComo a Mari está em casa\b/gi, "Como a sua parceira está em casa")
    .replace(/\bAssim que a Mari mandar\b/gi, "Assim que a sua parceira mandar")
    .replace(/\ba Mari pode me enviar\b/gi, "a sua parceira pode me enviar")
    .replace(/\bAssim que a Mari me mandar\b/gi, "Assim que a sua parceira me mandar")
    .replace(/\bfoto da Mari\b/gi, "foto da sua parceira");

  // 2. Se NÃO for primeira mensagem, remove saudações repetidas de abertura
  if (!isFirstMessage) {
    cleaned = cleaned.replace(/^(?:Bom dia|Boa tarde|Boa noite|Olá)!(?:\s+Tudo bem\??)?(?:\s+Seja muito bem-vindo\(a\)!?)?\s*/i, "");
    if (cleaned.length > 0) {
      cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }
  }

  // 3. Se o cliente for Casal, Mulher Solteira ou Criador de Conteúdo, remove qualquer citação acidental a passe/pagamento
  const isCriador = (
    knownLead?.perfil?.toLowerCase().includes("criador") ||
    knownLead?.experiencia?.toLowerCase().includes("criador") ||
    knownLead?.experiencia?.toLowerCase().includes("conteúdo") ||
    knownLead?.experiencia?.toLowerCase().includes("privacy") ||
    knownLead?.experiencia?.toLowerCase().includes("sexlog")
  );

  if (knownLead && (knownLead.perfil?.toLowerCase().includes("casal") || knownLead.perfil?.toLowerCase().includes("mulher") || isCriador)) {
    cleaned = cleaned
      .replace(/fez o pagamento do passe\??/gi, "já enviou a confirmação anti-fake?")
      .replace(/pagamento do passe/gi, "confirmação")
      .replace(/comprovante pix/gi, "confirmação")
      .replace(/por meio de um passe[^\n.]*/gi, "com entrada 100% gratuita para criadores parceiros!");
  }

  // 3.5 Nunca mencionar "plaquinha/placa com a data" para casal ou mulher solteira (substitui por áudio de 5s)
  if (!isCriador) {
    cleaned = cleaned.replace(
      /(?:ou\s+)?(?:uma\s+)?pla(?:quinha|ca)\s+com\s+a\s+data(?:\s+de\s+hoje)?/gi,
      "ou áudio curtinho de 5s",
    );
  }

  // 4. Se a verificação já foi recebida, impede que a IA peça foto/verificação de novo
  const jaVerificou = Boolean(knownLead?.verificacaoRecebida);
  const jaMandouFicha = Boolean(knownLead?.fichaRecebida);

  if (jaVerificou) {
    const lower = cleaned.toLowerCase();
    if (
      lower.includes("fotinho de vocês") ||
      lower.includes("aguardo da foto") ||
      lower.includes("manda a foto") ||
      lower.includes("mande sua foto") ||
      lower.includes("não chegou nenhuma foto") ||
      lower.includes("verificação rápida anti-fake") ||
      lower.includes("plaquinha com a data") ||
      lower.includes("placa com a data")
    ) {
      cleaned = isAprovado
        ? "Os links da nossa Portaria de Espera já foram enviados logo acima! 😉 Agora é só aguardar um instante que o Davi e a moderação já liberam vocês manualmente nos grupos temáticos!"
        : "Já recebemos a verificação de vocês por aqui! 😉 Agora é só aguardar um pouquinho que já damos sequência na liberação.";
    }
  }

  // 5. Se a ficha já foi recebida, nunca anexar/pedir a ficha em branco novamente
  if (!jaMandouFicha) {
    if (
      cleaned.toLowerCase().includes("vou te mandar a ficha") ||
      cleaned.toLowerCase().includes("vou mandar a ficha")
    ) {
      if (!cleaned.includes("TRIAGEM OFICIAL")) {
        cleaned += `\n\n${FICHA_TRIAGEM_TEMPLATE}`;
      }
    }
  } else if (cleaned.includes("CLUB CASALZAUM - TRIAGEM OFICIAL")) {
    cleaned = isAprovado
      ? "Já recebemos a ficha de vocês por aqui! 😉 Os links da Portaria estão logo acima — agora é só aguardar a aprovação manual da moderação."
      : "Já recebemos a ficha de vocês por aqui! 😉 Estamos dando sequência na liberação.";
  }

  return needsHuman ? `[HUMANO] ${cleaned}` : cleaned;
}

/**
 * 1. Provedor Groq (Super Rápido - Qwen 27B / GPT-OSS 120B)
 */
async function callGroq(userId, userMessage, knownLead) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY não configurada");

  const url = "https://api.groq.com/openai/v1/chat/completions";
  const history = conversationMemory.get(userId) || [];
  const isFirstMessage = history.length <= 1;

  const messages = [
    { role: "system", content: getSystemPrompt(isFirstMessage, knownLead) },
    ...history
  ];

  // Modelos ativos e válidos na conta Groq
  const models = ["qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"];
  let lastError;

  for (const model of models) {
    try {
      const response = await axios.post(
        url,
        {
          model,
          messages,
          temperature: 0.75,
          max_tokens: 420
        },
        {
          headers: { Authorization: `Bearer ${apiKey}` },
          timeout: 8000
        }
      );

      const reply = response?.data?.choices?.[0]?.message?.content;
      if (reply && reply.trim()) {
        infoLog(`[Groq] Modelo ativo: ${model}`);
        return sanitizarResposta(reply, isFirstMessage, knownLead);
      }
    } catch (err) {
      lastError = err;
      warningLog(`[Groq] Modelo ${model} falhou (${err.message}), tentando próximo...`);
    }
  }

  throw lastError || new Error("Groq retornou resposta vazia");
}

/**
 * 2. Provedor OpenRouter (Fallback Universal)
 */
async function callOpenRouter(userId, userMessage, knownLead) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY não configurada");

  const url = "https://openrouter.ai/api/v1/chat/completions";
  const history = conversationMemory.get(userId) || [];
  const isFirstMessage = history.length <= 1;

  const messages = [
    { role: "system", content: getSystemPrompt(isFirstMessage, knownLead) },
    ...history
  ];

  let reply = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await axios.post(
      url,
      {
        model: "openrouter/free",
        messages,
        temperature: 0.75,
        max_tokens: 300
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "HTTP-Referer": "https://clubcasalzaum",
          "X-Title": "Club Casalzaum Chatbot"
        },
        timeout: 10000
      }
    );

    reply = response?.data?.choices?.[0]?.message?.content;
    if (reply && reply.trim()) break;
  }

  if (!reply || !reply.trim()) throw new Error("OpenRouter retornou resposta vazia");
  return sanitizarResposta(reply, isFirstMessage, knownLead);
}

/**
 * Orquestrador com Memória e Fallback Inteligente
 */
export async function getAiResponse(userId, userMessage) {
  recordMessage(userId, "user", userMessage);

  const knownLead = obterLeadPorTelefone(userId);
  const history = conversationMemory.get(userId) || [];
  const isFirstMessage = history.length <= 1;

  const isAprovado = Boolean(
    knownLead?.linkEnviado || 
    knownLead?.status?.toLowerCase().includes("liberado") || 
    knownLead?.status?.toLowerCase().includes("aprovad") ||
    knownLead?.status?.toLowerCase().includes("portaria")
  );

  // Tentativa 1: Groq (Ultra rápido - Qwen 27B)
  try {
    const reply = await callGroq(userId, userMessage, knownLead);
    if (reply) {
      recordMessage(userId, "assistant", reply.replace(/^\[HUMANO\]\s*/i, ""));
      infoLog("[IA Chatbot] Resposta gerada via Groq (Qwen) ✅");
    } else {
      infoLog("[IA Chatbot] IA optou por encerrar a conversa em silêncio ([ENCERRAR]).");
    }
    return reply;
  } catch (err) {
    warningLog(`[IA Chatbot] Falha no Groq (${err.message}). Tentando OpenRouter...`);
  }

  // Tentativa 2: OpenRouter
  try {
    const reply = await callOpenRouter(userId, userMessage, knownLead);
    if (reply) {
      recordMessage(userId, "assistant", reply.replace(/^\[HUMANO\]\s*/i, ""));
      infoLog("[IA Chatbot] Resposta gerada via OpenRouter ✅");
    } else {
      infoLog("[IA Chatbot] IA optou por encerrar a conversa em silêncio ([ENCERRAR]).");
    }
    return reply;
  } catch (err) {
    errorLog(`[IA Chatbot] Falha no OpenRouter: ${err.message}`);
  }

  // Resposta de Contingência contextual com memória
  const { saudacao } = getPeriodoDoDia();
  const lowerMsg = userMessage.toLowerCase().trim();
  if (/^(entendi|ok|beleza|blz|certo|show|obrigad[oa]?|obg|valeu|👍|👌|😊|🙏)[.!\s]*$/i.test(lowerMsg)) {
    return null;
  }
  let fallbackReply = "";

  if (isAprovado) {
    if (lowerMsg.includes("obrigad") || lowerMsg.includes("valeu") || lowerMsg.includes("show") || lowerMsg.includes("obg")) {
      fallbackReply = "Por nada! Sejam muito bem-vindos ao Club Casalzaum! Curtam com respeito e qualquer dúvida estamos por aqui! Davi & Mari.";
    } else {
      fallbackReply = "Os links da nossa Portaria de Espera já foram enviados logo acima aqui na conversa! 😉 Agora é só aguardar um instante: vocês entram na Portaria e lá dentro o Davi e a moderação colocam vocês manualmente no grupo principal!";
    }
  } else if (/\b(ficha|triagem|formul[aá]rio)\b/i.test(lowerMsg)) {
    fallbackReply = `Com certeza! Podem preencher a nossa ficha de triagem oficial para avaliarmos o perfil de vocês:\n\n${FICHA_TRIAGEM_TEMPLATE}`;
  } else if (
    knownLead?.perfil?.toLowerCase().includes("casal") ||
    /\b(casal|casais)\b/i.test(lowerMsg)
  ) {
    fallbackReply =
      "Temos sim! O Club Casalzaum é a nossa comunidade liberal e para casais a entrada é 100% gratuita! 🥂\n\n" +
      `Para liberarmos o acesso de vocês, é só preencher nossa ficha rápida de triagem:\n\n${FICHA_TRIAGEM_TEMPLATE}`;
  } else if (/\b(grupo|liberal|entrar|participar)\b/i.test(lowerMsg)) {
    fallbackReply =
      `${saudacao}! Temos sim o Club Casalzaum 🥂\n\n` +
      "Para te passar certinho como funciona o acesso, me conte: vocês são casal, mulher solteira ou homem solteiro?";
  } else if (
    /\b(trabalhando|no trabalho|chegar em casa|em casa mais tarde|mais tarde|depois eu|depois a gente|agora n[aã]o posso|ocupad[oa])\b/i.test(
      lowerMsg
    )
  ) {
    fallbackReply = "Combinado! Ficamos no aguardo de vocês quando tiverem um tempinho livre. Bom descanso ou bom trabalho por aí! Davi & Mari.";
  } else if (history.length > 2) {
    fallbackReply = "Opa, deu uma travadinha aqui na minha tela 😅 Pode repetir ou me dizer certinho o que você precisa?";
  } else {
    fallbackReply = 
      `${saudacao}! Seja muito bem-vindo(a) ao Club Casalzaum! 🥂\n\n` +
      "Recebemos seu contato. Para te orientar sobre o acesso aos nossos grupos ou conteúdos exclusivos, me conte: você é casal, mulher solteira ou homem solteiro?";
  }

  const finalReply = sanitizarResposta(fallbackReply, isFirstMessage, knownLead);
  recordMessage(userId, "assistant", finalReply);
  return finalReply;
}
