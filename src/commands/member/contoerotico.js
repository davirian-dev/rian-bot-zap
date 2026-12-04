import { PREFIX } from "../../config.js";
import { drawFromDeck } from "../../utils/gameDeck.js";

const CONTOS_PRONTOS = [
  {
    titulo: "A Varanda do Hotel em Salvador",
    texto:
      "A brisa quente da barra entrava pela porta de vidro enquanto a luz baixa deixava só as silhuetas no espelho. Começou com um vinho gelado e um olhar demorado que dispensou qualquer palavra; quando percebemos, o sussurro no ouvido já tinha virado pegada firme, mãos explorando cada detalhe sem pressa e gemidos abafados pelo som do mar lá embaixo."
  },
  {
    titulo: "Primeira Noite no Club",
    texto:
      "Combinamos que iríamos só observar e tomar um drink. Bastou o primeiro toque consensual na pista escura e o convite direto de outro casal para a adrenalina subir. No reservado, o respeito e a química falaram mais alto: beijos demorados, olhares cúmplices e uma intensidade que deixou a gente conversando sobre aquela noite por semanas."
  },
  {
    titulo: "Áudio na Madrugada",
    texto:
      "Eram duas da manhã quando chegou um áudio de 12 segundos — só a respiração pesada e uma ordem baixinha dizendo exatamente o que ia acontecer quando nos encontrássemos no dia seguinte. Nem precisei responder com texto: mandei uma foto em visualização única e o encontro já estava selado antes mesmo de amanhecer."
  },
  {
    titulo: "Chuva Forte e Quarto Fechado",
    texto:
      "A chuva prendeu a gente no motel bem na hora do check-out e decidimos estender mais três horas. Sem celular, sem pressa: óleo quente na pele, massagem lenta que virou provocação pesada e dois rounds seguidos que fizeram a gente perder completamente a noção do relógio."
  },
  {
    titulo: "O Elevador Depois da Festa",
    texto:
      "Saindo da festa privê, ninguém aguentou esperar chegar no quarto. A porta do elevador fechou, a mão foi direto pra nuca e o beijo veio com tudo — respiração ofegante, riso nervoso e a certeza de que a madrugada estava só começando."
  },
  {
    titulo: "Jogo de Venda e Gelo",
    texto:
      "Com os olhos vendados, cada toque parecia dez vezes mais forte. Primeiro o cubo de gelo descendo devagar pelo pescoço, depois o calor da boca logo atrás, alternando arrepio e tesão até não aguentar mais pedir pra tirar a venda."
  },
  {
    titulo: "Bastidores da Gravação",
    texto:
      "A ideia era só testar a iluminação do quarto antes de começar a gravar. Quando a câmera ligou, o olhar trocado no espelho já tinha passado do ponto profissional: o roteiro foi esquecido no sofá e o que era pra ser um teste de 2 minutos virou a melhor cena da noite."
  },
  {
    titulo: "Piscina Aquecida de Madrugada",
    texto:
      "Todos os outros quartos já estavam em silêncio quando entramos na piscina aquecida sob o vapor da madrugada. A água escondia metade dos movimentos, mas os suspiros abafados e a pegada na borda entregavam tudo."
  },
  {
    titulo: "O Desafio da Festa Privê",
    texto:
      "Começou como uma brincadeira de verdade ou desafio na roda de drinks. Quando caiu o desafio de um beijo de 30 segundos no canto mais escuro da sala, ninguém parou no segundo 30 — e a conversa continuou no reservado até o amanhecer."
  },
  {
    titulo: "Espelho do Quarto de Frente",
    texto:
      "A luz vermelha do abajur refletia exatamente no espelho gigante da parede. Ver cada movimento em tempo real, o contraste das mãos na cintura e o olhar fixo pelo reflexo deixou a noite inteira com cara de filme."
  },
  {
    titulo: "Massagem Que Saiu do Controle",
    texto:
      "Era pra ser só uma massagem relaxante depois de uma semana corrida. O óleo quente escorreu pelas costas, a pressão foi descendo devagar e, antes mesmo de terminar os ombros, o clima já tinha virado provocação pura."
  },
  {
    titulo: "Carona Depois do Bar",
    texto:
      "O carro parou na garagem fechada, o motor desligou e o silêncio ficou pesado. Bastou um olhar de lado e o banco reclinado pra transformar uma despedida rápida em uma hora inteira de vidros embaçados."
  },
  {
    titulo: "Sexta-Feira Sem Celular",
    texto:
      "Combinamos deixar os celulares no modo avião até o dia seguinte. Vinho, playlist lenta e tempo de sobra para explorar sem pressa — quando não existe relógio, cada preliminar vira um evento principal."
  },
  {
    titulo: "O Primeiro Ménage Planejado",
    texto:
      "Foram semanas conversando no grupo até alinhar todos os limites e desejos. Na hora H, a leveza e o respeito deixaram tudo natural: risadas no começo, tensão subindo aos poucos e uma sintonia entre os três que superou qualquer expectativa."
  },
  {
    titulo: "Chuveiro com Vidro Embaçado",
    texto:
      "A água quente batendo nos ombros, o vapor tomando conta do banheiro e a mão puxando pela cintura contra o azulejo. O beijo molhado misturado com a água correndo fez o banho durar o triplo do normal."
  },
  {
    titulo: "A Mensagem no Meio do Jantar",
    texto:
      "Do outro lado da mesa, cara de anjo tomando vinho; por baixo da toalha, o celular vibrando com uma mensagem dizendo exatamente o que ia acontecer assim que a conta chegasse. Foi o jantar mais rápido da nossa vida."
  },
  {
    titulo: "Domingo Preguiçoso de Manhã",
    texto:
      "A luz entrando pela fresta da cortina, lençol bagunçado e zero compromisso no dia. Começou com um abraço por trás ainda meio dormindo e terminou em dois rounds demorados antes mesmo do café da manhã."
  },
  {
    titulo: "Troca de Papéis na Suíte",
    texto:
      "Naquela noite combinamos inverter completamente quem mandava. Ver quem sempre era mais tímido assumir o controle, ditar o ritmo e dar ordens no ouvido foi a maior surpresa — e o maior tesão — do mês inteiro."
  }
];

export default {
  name: "contoerotico",
  description:
    "Publica um conto erótico formatado (com opção anônima) ou sorteia um conto pronto",
  commands: ["contoerotico", "contos", "historiahot"],
  usage: `${PREFIX}contoerotico (sorteia um conto)
${PREFIX}contoerotico Título | Seu conto...
${PREFIX}contoerotico anonimo Seu conto...`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    fullArgs,
    remoteJid,
    userLid,
    pushName,
    socket,
    webMessage,
    sendText,
    sendReact,
  }) => {
    const raw = (fullArgs || "").trim();
    await sendReact("📖");

    if (!raw) {
      const conto = drawFromDeck(remoteJid, "contoerotico", CONTOS_PRONTOS);
      return await sendText(
        `📖 *CONTO ERÓTICO DO CLUB (+18)* 🔥\n\n` +
        `✨ *${conto.titulo}*\n\n` +
        `_${conto.texto}_\n\n` +
        `💬 _Quer mandar o seu? Use *${PREFIX}contoerotico seu conto* ou *${PREFIX}contoerotico anonimo seu conto*!_`
      );
    }

    const isAnon = /^an[oô]nimo\b/i.test(raw);
    const cleaned = isAnon ? raw.replace(/^an[oô]nimo\b\s*/i, "").trim() : raw;

    if (isAnon) {
      try {
        await socket.sendMessage(remoteJid, { delete: webMessage.key });
      } catch (_) {}
    }

    let titulo = "Conto da Comunidade";
    let texto = cleaned;

    if (cleaned.includes("|")) {
      const [t, ...rest] = cleaned.split("|");
      if (t.trim() && rest.join("|").trim()) {
        titulo = t.trim();
        texto = rest.join("|").trim();
      }
    }

    const autorLinha = isAnon
      ? "🕵️ *Autor(a):* Anônimo(a)"
      : `✍️ *Autor(a):* ${userLid ? `@${userLid.split("@")[0]}` : pushName || "Membro"}`;

    await sendText(
      `📖 *CONTO ERÓTICO (+18)* 🔥\n\n` +
      `✨ *${titulo}*\n` +
      `${autorLinha}\n\n` +
      `_${texto}_\n\n` +
      `🔥 _Curtiram o conto? Reajam com 🔥 ou mandem o de vocês!_`,
      !isAnon && userLid ? [userLid] : []
    );
  },
};
