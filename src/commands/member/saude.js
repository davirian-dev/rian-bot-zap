import { PREFIX } from "../../config.js";

export default {
  name: "saude",
  description: "Guia oficial de cuidado, prevenção de IST, higiene e responsabilidade no meio liberal",
  commands: ["saude", "higiene", "ist", "prevencao", "camisinha", "prep", "pep"],
  usage: `${PREFIX}saude`,

  handle: async ({ sendReply, sendReact }) => {
    await sendReact("🩺");

    const msg =
`🩺 *GUIA DE CUIDADO, PREVENÇÃO & RESPONSABILIDADE — CLUB CASALZAUM* 🔞

A liberdade combina com informação, consentimento e cuidado mútuo:

🤝 *1. ANTES DE QUALQUER ENCONTRO:*
• *Conversem com clareza:* alinhem limites, expectativas e práticas aceitas.
• *Consentimento livre e contínuo:* um "sim" pode ser retirado a qualquer momento. Silêncio ou hesitação não é consentimento.
• *Sinal de pausa:* combinem uma palavra ou gesto para parar imediatamente se alguém ficar desconfortável.

🛡️ *2. COMO REDUZIR O RISCO DE IST:*
• *Preservativos:* use camisinha externa ou interna e troque a cada prática e parceiro(a). Nunca use duas ao mesmo tempo.
• *Barreiras & brinquedos:* use barreiras no sexo oral quando indicado, higienize brinquedos e troque o preservativo a cada pessoa/prática.
• *Lubrificante:* prefira à base de água ou silicone com látex (óleos podem danificar o preservativo).
• *Vacinação & cuidado:* mantenha vacinas contra HPV e Hepatite B em dia e higienização pessoal sempre antes do encontro.

🧪 *3. TESTAGEM, PrEP & PEP:*
• *Testagem regular:* aparência saudável não garante ausência de IST; faça testes periodicamente.
• *PrEP:* medicamento preventivo para pessoas HIV-negativas (com orientação médica).
• *PEP (urgência):* após possível exposição ao HIV ou rompimento do preservativo, procure atendimento de urgência *o quanto antes (no máximo em até 72h)* — não faça duchas internas e não espere sintomas.

🏥 *Onde buscar ajuda no Brasil:* UBS, CTA/SAE ou serviço especializado em IST/HIV.
_Prevenção não é desconfiança — é cuidado mútuo. Material educativo (@casalzaumofc); não substitui orientação médica._`;

    await sendReply(msg);
  },
};
