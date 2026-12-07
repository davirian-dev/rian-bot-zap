import { PREFIX } from "../../config.js";

export default {
  name: "meioliberal",
  description: "Guia oficial Entenda o Meio Liberal: dicas para casais, solteiros e glossário",
  commands: ["meioliberal", "guialiberal", "glossario", "iniciantes"],
  usage: `${PREFIX}meioliberal`,

  handle: async ({ sendReply, sendReact }) => {
    await sendReact("📖");

    const msg =
`📖 *ENTENDA O MEIO LIBERAL — CLUB CASALZAUM* 🥂
_Informação, liberdade, consentimento e respeito_

💑 *PARA CASAIS:*
• *Decisão conjunta:* os dois precisam querer, sem pressão ou chantagem.
• *Conversem antes:* alinhem desejos, ciúmes, limites, proteção e sinal de pausa.
• *Sem obrigação:* vocês podem apenas conversar, fazer amizades e curtir eventos sem avançar para contato íntimo.

🙋 *PARA SOLTEIRAS E SOLTEIROS:*
• *Você tem voz e limites:* ser solteiro(a) não significa estar disponível para tudo.
• *Respeite os acordos:* confirme que todos os envolvidos sabem e concordam.
• *Priorize sua segurança:* marque o primeiro encontro em local seguro e organize seu próprio transporte.

📚 *GLOSSÁRIO RÁPIDO:*
• *Casal liberal:* casal que, por acordo mútuo, explora experiências consensuais.
• *Swing:* experiências consensuais entre casais e/ou com outras pessoas.
• *Ménage:* experiência íntima consensual envolvendo três adultos.
• *Soft swap / Full swap:* diferencia tipos de troca/contato — sempre esclareçam antes o que cada um entende.

🤝 *Regra mais importante:* Consentimento livre, claro e contínuo. Cada pessoa tem o direito de escolher sua experiência — e de dizer "não".

👉 Veja também: \`${PREFIX}regras\` | \`${PREFIX}saude\` | \`${PREFIX}privacidade\``;

    await sendReply(msg);
  },
};
