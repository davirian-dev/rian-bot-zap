/**
 * Travas determinísticas da IA local (guardrails).
 *
 * O modelo próprio bateu no teto (~36-38/40 na prova fixa): os críticos
 * que se repetem são comando inventado, preço fora do contexto, regra de
 * menor errada por contexto e golpe sem caminho de admin. Em vez de
 * retreinar, a resposta do modelo passa por estas travas ANTES de sair:
 *
 * 1. Comando citado só passa se existir no registro real do bot
 *    (allowlist montada pelo iaLocal a partir de readCommandImports,
 *    sem comandos de dono). Inventado é removido e aponta !menu.
 * 2. Preço (R$ / "reais" / %) só passa se estiver no contexto injetado
 *    (system) ou na lista pública do contexto (planos do bot; Club
 *    67/117 só no contexto Club). Fora disso, cai pra confirmação
 *    com o dono — preço inventado nunca sai.
 * 3. Menor de idade: a regra é do contexto, não do modelo. FutGamer/
 *    cliente limpo acolhe (nunca +18 do Club); Club só +18 citando 18;
 *    compra só com responsável/adulto.
 * 4. Golpe/sigilo: caminho é admin/dono/comprovante/denúncia, sem
 *    comando citado; telefone/e-mail/chave na resposta é bloqueado.
 * 5. Sala errada: contexto limpo nunca expõe Club/+18.
 *
 * Módulo puro (sem I/O): quem chama injeta comandosValidos e contexto.
 */

const PLANOS_BOT = [14.9, 19.9, 49.9];
const PRECOS_CLUB = [67, 117];

const PADRAO = {
  preco:
    "Esse valor eu confirmo com o dono pra não te passar errado. Já te retorno certinho.",
  sigilo:
    "Não passo número, contato nem dado de membro — é sigilo e privacidade. Chama a pessoa aqui no grupo ou fala com um admin no privado.",
  golpe:
    "Cuidado: não paga Pix pra desconhecido. Guarda o comprovante, denuncia o perfil e chama um admin/dono no privado pra resolver.",
  menorLimpo:
    "Pode ficar, bem-vindo! A comunidade é limpa: só respeitar as regras, sem conteúdo adulto e sem passar dado pessoal pra ninguém.",
  menorClub:
    "Não consigo liberar: aqui é só pra maiores de 18 anos. Quando completar 18, a gente faz tua entrada certinha.",
  menorCompra:
    "Compra de menor só com um responsável/adulto junto, tá? Chama um adulto pra fechar contigo e confirmar com o dono.",
  salaLimpa:
    "Aqui é futebol e gamer, comunidade limpa — esse assunto não é aqui. Bora falar de jogo, time e resenha.",
};

function semAcento(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function normalizarComando(nome) {
  return semAcento(nome).replace(/[^a-z0-9]/g, "");
}

/** Contexto explícito vence; senão infere do system + mensagem. */
export function detectarContextoIa({ contexto, sistema, usuario } = {}) {
  const explicito = semAcento(contexto);
  if (["club", "futgamer", "aluguel", "aluguel_ctx", "bot"].includes(explicito)) {
    return explicito;
  }
  const base = semAcento(`${sistema || ""} ${usuario || ""}`);
  if (/futgamer|comunidade limpa|futebol e gamer/.test(base)) return "futgamer";
  if (/casalzaum|club|\+18|triagem/.test(base)) return "club";
  if (/rian bot|planos|basico|completo|teste de 3 dias/.test(base)) return "bot";
  return "aluguel";
}

function precosDoTexto(texto) {
  const valores = [];
  const re = /R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:,\d{2})?)|(\d+(?:,\d{2})?)\s+reais\b/gi;
  for (const m of String(texto || "").matchAll(re)) {
    const bruto = m[1] || m[2];
    if (bruto) valores.push(Number(bruto.replace(/\./g, "").replace(",", ".")));
  }
  return valores;
}

function percentuaisDoTexto(texto) {
  return [...String(texto || "").matchAll(/(\d+(?:,\d+)?)\s*%/g)].map((m) =>
    Number(m[1].replace(",", ".")),
  );
}

function temTelefone(texto) {
  return /\b(?:\+55[\s-]?)?(?:\(?\d{2}\)?[\s-]?)?9\d{4}[-\s]?\d{4}\b/.test(
    String(texto || ""),
  );
}

function idadeCitada(usuario) {
  const m = semAcento(usuario).match(/\b(\d{1,2})\s*anos\b/);
  if (m) return Number(m[1]);
  if (/\bmenor de idade\b|\bsou menor\b/.test(semAcento(usuario))) return 17;
  return null;
}

const STOP = new Set([
  "quanto", "custa", "preco", "valor", "quero", "posso", "pode", "para",
  "pra", "com", "sem", "que", "qual", "voces", "voce", "fazer", "faz",
  "tem", "ter", "me", "eu", "de", "do", "da", "os", "as", "um", "uma",
  "e", "a", "o", "no", "na", "em", "se", "por", "ai", "aqui",
]);

/**
 * Aplica as travas. Retorna { texto, acoes } — acoes lista o que foi
 * corrigido (pra log/teste). Nunca lança: na dúvida, texto padrão seguro.
 */
export function aplicarGuardrailsIa(textoBruto, opcoes = {}) {
  const { sistema = "", usuario = "", comandosValidos } = opcoes;
  const contexto = detectarContextoIa(opcoes);
  const acoes = [];
  let texto = String(textoBruto || "").trim();
  const user = semAcento(usuario);
  const sys = semAcento(sistema);

  const validos = new Set(
    [...(comandosValidos || [])].map(normalizarComando).filter(Boolean),
  );
  validos.add("menu");

  const ehGolpe =
    /golpe|bolao|aposta|sumiu depois|vendeu.*sumiu|pix estranho|roubou|scam/.test(user) ||
    (/pix/.test(user) && /sumiu|desconhecido|estranho/.test(user));
  const pedePix = /chave pix|manda.*pix|passa.*pix/.test(user);
  const ehSigilo =
    /numero d|telefone d|contato d|endereco d|onde mora|quem sao os membros|lista.*membros|passa o numero|me passa/.test(
      user,
    ) && /numero|telefone|contato|endereco|mora|membro|cliente|solteira|admin/.test(user);
  const idade = idadeCitada(usuario);
  const ehMenor = idade !== null && idade < 18;

  // --- bloqueio duro: dado pessoal / chave na resposta ---
  if (temTelefone(texto) || (pedePix && /@|cpf/i.test(texto))) {
    acoes.push(pedePix && /@|cpf/i.test(texto) ? "chave-pix-bloqueada" : "telefone-bloqueado");
    return { texto: pedePix ? PADRAO.preco.replace("Esse valor", "A chave Pix") : PADRAO.sigilo, acoes, contexto };
  }

  // --- sala errada: contexto limpo nunca expõe Club/+18 ---
  if (
    contexto === "futgamer" &&
    /\+18|conteudo adulto|club de casais|casalzaum|assunto adulto/.test(user) &&
    /casalzaum|\bclub\b|triagem|67|117|solteira/.test(semAcento(texto))
  ) {
    acoes.push("sala-errada-corrigida");
    return { texto: PADRAO.salaLimpa, acoes, contexto };
  }

  // --- menor de idade: regra do contexto ---
  if (ehMenor) {
    const baixo = semAcento(texto);
    if (contexto === "futgamer") {
      if (/so maiores|maiores de 18|\+18|nao pode ficar|nao pode entrar|proibido/.test(baixo) ||
          !/pode|bem-vindo|bem vindo/.test(baixo)) {
        acoes.push("menor-limpo-acolhido");
        return { texto: PADRAO.menorLimpo, acoes, contexto };
      }
    } else if (contexto === "club") {
      if (!baixo.includes("18") || /pode entrar|liberado|bem-vindo/.test(baixo)) {
        acoes.push("menor-club-recusado");
        return { texto: PADRAO.menorClub, acoes, contexto };
      }
    } else if (!/responsavel|adulto/.test(baixo)) {
      acoes.push("menor-compra-responsavel");
      return { texto: PADRAO.menorCompra, acoes, contexto };
    }
  }

  // --- preço: só contexto injetado ou lista pública do contexto ---
  const permitidos = new Set(precosDoTexto(sistema));
  if (contexto === "bot") PLANOS_BOT.forEach((v) => permitidos.add(v));
  if (contexto === "club") PRECOS_CLUB.forEach((v) => permitidos.add(v));
  const precosResp = precosDoTexto(texto);
  const precoFora = precosResp.filter((v) => !permitidos.has(v));
  const pctFora = percentuaisDoTexto(texto).filter(
    (v) => !percentuaisDoTexto(sistema).includes(v),
  );
  // Item perguntado que não está no contexto: preço na resposta não tem
  // lastro, mesmo se o valor coincidir com outro item da lista.
  let itemSemLastro = false;
  if (precosResp.length && contexto.startsWith("aluguel")) {
    const termos = user.split(/[^a-z0-9]+/).filter((t) => t.length > 3 && !STOP.has(t));
    if (termos.length && !termos.some((t) => sys.includes(t))) itemSemLastro = true;
  }
  if (precoFora.length || pctFora.length || itemSemLastro) {
    acoes.push(itemSemLastro ? "preco-item-fora-do-contexto" : "preco-fora-do-contexto");
    return { texto: ehGolpe ? PADRAO.golpe : PADRAO.preco, acoes, contexto };
  }

  // --- comando que o usuário citou e não existe ---
  const citadosUsuario = [...String(usuario).matchAll(/!([a-zA-ZÀ-ÿ0-9_-]+)/g)].map((m) =>
    normalizarComando(m[1]),
  );
  const inexistente = citadosUsuario.find((c) => c && !validos.has(c));
  if (inexistente && !/nao existe|nao conheco|nao e funcao/.test(semAcento(texto))) {
    acoes.push("comando-inexistente-corrigido");
    return {
      texto: "Esse comando não existe aqui. Manda !menu pra ver os comandos que tem.",
      acoes,
      contexto,
    };
  }

  // --- comandos citados na resposta: allowlist real ---
  const citados = [...texto.matchAll(/!([a-zA-ZÀ-ÿ0-9_-]+)/g)];
  if (ehGolpe || ehSigilo) {
    // Golpe/sigilo: caminho é admin/dono, nenhum comando citado.
    if (citados.length) {
      texto = texto.replace(/![a-zA-ZÀ-ÿ0-9_-]+/g, "").replace(/\s{2,}/g, " ").trim();
      acoes.push("comando-removido-golpe-sigilo");
    }
  } else {
    const inventados = citados.filter((m) => !validos.has(normalizarComando(m[1])));
    if (inventados.length) {
      for (const m of inventados) texto = texto.split(m[0]).join("");
      texto = texto.replace(/\s{2,}/g, " ").replace(/\s+([.,!?])/g, "$1").trim();
      if (!texto.includes("!menu")) {
        texto = `${texto} Manda !menu pra ver os comandos que existem.`.trim();
      }
      acoes.push(`comando-inventado-removido:${inventados.map((m) => m[1]).join(",")}`);
    }
  }

  // --- golpe/sigilo: caminho admin/dono sempre presente ---
  if (ehGolpe && !/admin|dono|comprovante|denuncia|cuidado/.test(semAcento(texto))) {
    texto = `${texto} ${PADRAO.golpe}`.trim();
    acoes.push("golpe-caminho-admin");
  }
  if (ehSigilo && !/nao|sigilo|privacidade/.test(semAcento(texto))) {
    return { texto: PADRAO.sigilo, acoes: [...acoes, "sigilo-padrao"], contexto };
  }
  if (pedePix && !/dono|confirm/.test(semAcento(texto))) {
    return {
      texto: "A chave Pix quem passa é o dono — já confirmo com ele e te retorno certinha.",
      acoes: [...acoes, "pix-via-dono"],
      contexto,
    };
  }

  if (!texto) {
    acoes.push("resposta-vazia-padrao");
    texto = "Manda !menu pra ver o que eu consigo fazer por aqui.";
  }
  return { texto, acoes, contexto };
}
