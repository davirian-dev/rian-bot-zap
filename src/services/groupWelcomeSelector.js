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

Aqui é apenas a *recepção e triagem*. O *Club Casalzaum* é uma comunidade liberal adulta (+18) com *12 subgrupos temáticos* (resenha, prévias, dicas, festas e encontros reais com sigilo e respeito) — o movimento rola lá dentro do *Grupo Principal* após a liberação.

✅ *Grátis:* Casais *(entrando juntos: esposo e esposa — se só o esposo entrar, entra como solteiro e paga; esposa sozinha OK)*, Mulheres Solteiras e Criadores(as) de Conteúdo +18 (homem ou mulher)
🙋‍♂️ *Homem Solteiro com amiga (solteira):* isento de taxa, mas a permanência depende da dela (se a amiga sair, ele também sai)
👑 *Homem Solteiro comum:* triagem + passe (digite *!planos*)

📸 *Para liberar sua entrada, envie no PV da moderação:*
• Foto simples com 👍 *OU* áudio de 5s falando nome e cidade *(se for casal, foto de ambos juntos ou áudio de ambos)*
🌐 *Faça seu perfil / triagem pelo site:* https://clubcasalzaum.vercel.app

📌 *Dúvidas?* Digite *!comofunciona* ou *!regras* — já te atendemos! 🥂🔥`
    );
  }

  // 2. 🥂 GERAL | CLUB CASALZAUM (GRUPO PRINCIPAL DENTRO DA COMUNIDADE)
  if (g.includes("geral") && !g.includes("prévia") && !g.includes("previa")) {
    return (
`👑 *BEM-VINDO(A) AO GERAL — CLUB CASALZAUM!* 🥂🔥

Oi @member! Cole aqui sua apresentação da triagem ou mande rapidinho:
• *Perfil & Cidade:* (Casal / Solteira / Single + cidade)
• *O que busca & PV:* (amizades, festas, encontros | PV aberto ou só com permissão)

📌 *Regras de ouro:* respeito absoluto, zero invasão de PV sem permissão e conteúdo explícito sempre em *Visualização Única (1x)*.

⚡ *Atalhos do Club:*
• *!setperfil* (cria sua ficha no grupo + site) • *!perfis* (quem é quem no grupo)
• *!dinamica* (grade da semana) • *!perfil* (sua patente) • *!jogos*
• *!correio* ou *!confissao* no PV do bot (envia 100% anônimo aqui)
• 🔓 *Área de Membros no Site:* faça seu cadastro na comunidade em https://clubcasalzaum.vercel.app/comunidade/#afinidades _(Senha deste mês: *123*)_

Sinta-se em casa e boa resenha! 😈✨`
    );
  }

  // 3. 🔥 CASAIS & SOLTEIRAS | CLUB CASALZAUM
  if (g.includes("casais & solteiras") || g.includes("casais e solteiras")) {
    return (
`🔥 *BEM-VINDO(A) AO CASAIS & SOLTEIRAS!* 🌶️

Olá @member! Chegando no espaço mais quente e respeitoso da comunidade!
Aqui casais liberais e mulheres solteiras interagem com cumplicidade, liberdade e afinidade.

📣 *APRESENTE-SE E CRIE SUA FICHA:*
Se ainda não se apresentou, mande uma mensagem rápida dizendo quem é você (ou o casal), cidade e o que busca!
Dica: use *!setperfil* para salvar sua ficha fixa no grupo e entrar no Diretório Fechado do Club: https://clubcasalzaum.vercel.app/comunidade/#afinidades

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
`🥳 *CHEGOU NA ÁREA VIP DE FESTAS & EVENTOS, @member!* 🍾🔥

Aqui não precisa se apresentar de novo — é só ficar de olho nos *avisos fixados* com datas, casas liberais, resenhas exclusivas e encontros presenciais do *Club Casalzaum*!

🔥 *E aí, já está pronto(a) pro próximo rolê?*
Conta rapidinho: você curte mais *casa de swing/balada liberal*, *resenha intimista* ou *festa temática*? 🥂😈`
    );
  }

  // 6. 💲 CRIADORES & NETWORK | CLUB CASALZAUM
  if (g.includes("criador") || g.includes("network")) {
    return (
`🎬 *BEM-VINDO(A) AO CRIADORES & NETWORK!* 💼👑

Olá @member! Espaço dedicado a parcerias, troca de experiências, collabs de gravação e networking de altíssimo nível entre criadores de conteúdo e membros entusiastas.

📣 *APRESENTE SEU PROJETO:*
Conte quem é você, quais plataformas produz (Privacy, OnlyFans, etc.) e que tipo de collab procura!
Use *!setperfil* para salvar sua ficha e aparecer na Vitrine do Club: https://clubcasalzaum.vercel.app/comunidade/#criadores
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
