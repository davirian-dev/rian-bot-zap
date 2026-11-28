/**
 * Mapeador Inteligente de Mensagens de Boas-Vindas por Subgrupo - Club Casalzaum
 * Cada grupo possui sua identidade própria:
 * - Portaria: Recepção segura, aguardar aprovação, foto/áudio anti-fake. (Apresentação NÃO é aqui, é no Geral).
 * - Geral: Apresentação OBRIGATÓRIA (copiar e colar a ficha pronta), resenha e interação.
 * - Casais & Solteiras: Conexões, conversas liberais e afinidades.
 * - Casadas e Solteiras: Espaço 100% feminino e acolhedor.
 * - Festas & Eventos: Encontros presenciais e resenhas VIP.
 * - Criadores & Network: Collabs, mídias e parcerias.
 * - Salvador & Região: Encontros locais na Bahia.
 * - 40+ Liberal: Maturidade e discrição.
 * - Contos Eróticos: Relatos, fantasias e fetiches.
 * - Prévias VIP +18: Amostras autorizadas e novidades exclusivas.
 */

export function obterMensagemBoasVindasGrupo(grupoNome) {
  const g = (grupoNome || "").toLowerCase();

  // 1. 🔑 PORTARIA & RECEPÇÃO SEGURA (SALA DE ESPERA)
  if (g.includes("portaria")) {
    return (
`👋 Oi @member! Bem-vindo(a) à *Portaria do Club Casalzaum* 🔑🔞

━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ *LEIA ANTES DE SAIR — LEVA SÓ 20 SEGUNDOS!*
━━━━━━━━━━━━━━━━━━━━━━━━━━━

🤔 *O QUE É O CLUB CASALZAUM?*
Somos o *Davi & a Mari*, um casal real, liberal e criador de conteúdo adulto (+18) 🔞
Criamos uma comunidade privada com casais exibicionistas, mulheres, criadores de conteúdo e admiradores — tudo em um ambiente de respeito mútuo, resenha quente e muita liberdade.

🚪 *E ESSE GRUPO AQUI, O QUE É?*
Este é apenas a nossa *PORTARIA* — a sala de triagem e recepção.
Aqui não rola conteúdo ainda. O movimento de verdade (prévias, exibições, resenha, encontros e muito mais) acontece no *Grupo Principal*, que liberamos após uma verificação rápida anti-fake!

━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ *QUEM ENTRA GRATUITAMENTE:*

💃 *Mulher* (solteira ou casada) — 100% grátis
👩‍❤️‍👨 *Casal* (liberal ou exibicionista) — 100% grátis
🎬 *Criador(a) de Conteúdo +18* — 100% grátis (pode divulgar prévias!)

👑 *Homem Solteiro* — acesso VIP mediante taxa (para manter o equilíbrio e proteger a privacidade das mulheres do grupo). Digite *!planos* para ver os valores.

━━━━━━━━━━━━━━━━━━━━━━━━━━━
📸 *SEU PRÓXIMO PASSO (1 minuto só):*
Envie aqui no grupo ou no nosso PV uma das opções abaixo para liberar sua entrada:
• Foto simples com o sinal de 👍 e um papel com a data de hoje *OU*
• Áudio rápido de 5 segundos dizendo seu nome e cidade

💬 Chame a moderação no privado: *@casalzaumofc*

Aguarda um instante — já estamos te atendendo! 🥂🔥`
    );
  }

  // 2. 🥂 GERAL | CLUB CASALZAUM (GRUPO PRINCIPAL DENTRO DA COMUNIDADE)
  if (g.includes("geral") && !g.includes("prévia") && !g.includes("previa")) {
    return (
`👑 *BEM-VINDO(A) AO GRUPO GERAL DO CLUB CASALZAUM!* 🔞

Olá @member! Que alegria ter você aqui dentro da nossa Comunidade Principal! 🥂✨

📣 *HORA DA SUA APRESENTAÇÃO OBRIGATÓRIA:*
Este é o grupo oficial de apresentações e resenha aberta!
👉 **Cole aqui agora no grupo o texto da sua apresentação** que você copiou no site da triagem!

Caso não tenha copiado, envie respondendo este modelo rápido:
• *Quem sou/somos:* (Casal, Mulher Solteira ou Single)
• *Cidade/Estado:*
• *Experiência no meio:* (Iniciante, curioso ou experiente)
• *Objetivo no Club:* (Amizades, resenha, festas ou encontros)
• *Regra do seu PV:* (Liberado ou Apenas com permissão no grupo)

📌 *REGRAS DE CONVIVÊNCIA:*
1. Respeito mútuo absoluto e sem julgamentos.
2. Invasão de PV sem autorização dá banimento imediato.
3. Proibido links externos e desrespeito.

🎮 *DIVERSÃO & JOGOS DO ROBÔ:*
Aqui no grupo você também pode interagir com os nossos jogos liberados:
👉 Digite *!jogos* para ver a lista (Jogo da Forca, Jogo da Velha, Cassino, Raspadinha, Cantadas, Eu Nunca e muito mais)!
👉 Digite *!menu* para ver todas as ferramentas.

Sinta-se em casa e boa resenha com a família Casalzaum! 😈🔥`
    );
  }

  // 3. 🔥 CASAIS & SOLTEIRAS | CLUB CASALZAUM
  if (g.includes("casais & solteiras") || g.includes("casais e solteiras")) {
    return (
`🔥 *BEM-VINDO(A) AO CASAIS & SOLTEIRAS!* 🌶️

Olá @member! Chegando no espaço mais quente e respeitoso da comunidade!
Aqui casais liberais e mulheres solteiras interagem com cumplicidade, liberdade e afinidade.

📣 *APRESENTE-SE:*
Se ainda não se apresentou, mande uma mensagem rápida dizendo quem é você (ou o casal), cidade e o que busca na comunidade!

📌 *Dica de Ouro:*
Afinidades acontecem na resenha com consentimento mútuo. Jamais invada o PV de ninguém sem autorização prévia conquistada aqui no grupo! Divirta-se! 🥂✨

🎮 *Para quebrar o gelo e brincar:* Digite *!jogos* (Forca, Velha, Cassino, Cantadas e mais)!`
    );
  }

  // 4. 👑 CASADAS E SOLTEIRAS | CLUBE DELAS
  if (g.includes("casadas e solteiras") || g.includes("delas") || g.includes("mulheres")) {
    return (
`👑 *BEM-VINDA AO CLUBE DELAS!* 💕✨

Olá @member! Este é um espaço 100% exclusivo e seguro para mulheres casadas e solteiras da comunidade.
Aqui conversamos abertamente sobre tudo: empoderamento, dicas, segurança, experiências e cumplicidade feminina, sem interferência masculina!

📣 *APRESENTE-SE:*
Mande um "oii" contando de onde você é e o que te trouxe ao Clube! Sinta-se totalmente livre e em casa! 🌸🥂`
    );
  }

  // 5. 🥳 FESTAS & EVENTOS | CLUB CASALZAUM
  if (g.includes("festa") || g.includes("evento")) {
    return (
`🥳 *BEM-VINDO(A) AO GRUPO DE FESTAS & EVENTOS VIP!* 🍾✨

Olá @member! Aqui organizamos nossos encontros presenciais, resenhas exclusivas, aniversários e as noites liberais do Club Casalzaum!

📣 *APRESENTE-SE PARA A GALERA:*
Diga quem é você (ou vocês), de qual cidade/bairro são e quais tipos de rolês e festas mais curtem!

Fique atento(a) aos avisos fixados com locais, datas e confirmações de presença com a moderação! 🎉🥂`
    );
  }

  // 6. 💲 CRIADORES & NETWORK | CLUB CASALZAUM
  if (g.includes("criador") || g.includes("network")) {
    return (
`🎬 *BEM-VINDO(A) AO CRIADORES & NETWORK!* 💼👑

Olá @member! Espaço dedicado a parcerias, troca de experiências, collabs de gravação e networking de altíssimo nível entre criadores de conteúdo e membros entusiastas.

📣 *APRESENTE SEU PROJETO:*
Conte quem é você, quais plataformas produz (Privacy, OnlyFans, etc.) e que tipo de collab procura!
Foque em colaborações profissionais e conexões de valor! 🚀`
    );
  }

  // 7. 📍 SALVADOR & REGIÃO | CLUB CASALZAUM
  if (g.includes("salvador") || g.includes("região") || g.includes("regiao")) {
    return (
`📍 *BEM-VINDO(A) AO SALVADOR & REGIÃO!* ☀️🌴

Olá @member! O cantinho baiano da nossa comunidade!
Aqui concentramos os membros de Salvador, Lauro de Freitas, Litoral Norte e cidades vizinhas para resenhas locais, encontros reais e amizades pertinho de casa!

📣 *MANDA SUA APRESENTAÇÃO AÍ:*
Diga seu bairro ou cidade aqui da Bahia, se é casal ou single e que tipo de rolê costuma curtir!

Axé, respeite todo mundo no privado e seja muito bem-vindo(a)! 🥂✨`
    );
  }

  // 8. 40+ LIBERAL | CLUB CASALZAUM
  if (g.includes("40+") || g.includes("quarenta")) {
    return (
`🥂 *BEM-VINDO(A) AO 40+ LIBERAL!* 🌟

Olá @member! Espaço dedicado a casais e singles com mais maturidade, discrição e experiência de vida no meio liberal.

📣 *APRESENTAÇÃO:*
Chegue com calma, conte de qual cidade você é e compartilhe um pouco da sua vivência no meio!
Resenha elegante, conversas de alto nível e total sigilo. Aproveite! 🥂`
    );
  }

  // 9. 💬 CONTOS ERÓTICOS | CLUB CASALZAUM
  if (g.includes("conto") || g.includes("erótico") || g.includes("erotico")) {
    return (
`📖 *BEM-VINDO(A) AO CONTOS ERÓTICOS!* ✍️🔥

Olá @member! O espaço da comunidade para soltar a imaginação.
Compartilhe seus relatos reais, fetiches, fantasias e leia as melhores histórias dos membros do Clube. Conteúdo envolvente com respeito mútuo! 🔥`
    );
  }

  // 10. PRÉVIA VIP +18 | GERAL
  if (g.includes("prévia") || g.includes("previa")) {
    return (
`🔞 *BEM-VINDO(A) AO PRÉVIA VIP +18!* 🔥

Olá @member! Aqui são postadas amostras autorizadas, bastidores e novidades exclusivas de Davi & Mari e criadores parceiros.
Lembre-se: respeito às mídias e sigilo absoluto (proibido prints)! 😈✨`
    );
  }

  // DEFAULT (COMUNIDADE GERAL / CLUB CASALZAUM / AVISOS)
  return (
`👑 *BEM-VINDO(A) AO CLUB CASALZAUM!* 🔞

Olá @member! É uma alegria enorme ter você na nossa comunidade oficial! 🥂✨

📣 *MANDA SUA APRESENTAÇÃO:*
Diga de onde você é, se é casal ou solteiro(a) e o que busca na nossa família!
Lembre-se de respeitar o privado de todos e boa resenha! Abraços, Davi & Mari.`
  );
}
