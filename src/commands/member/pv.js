import { PREFIX } from "../../config.js";

export default {
  name: "pv",
  description: "Explica o que fazer caso alguém invada o seu privado (PV) sem permissão",
  commands: ["pv", "invasao", "incomodo", "pvproibido"],
  usage: `${PREFIX}pv`,

  handle: async ({ sendReply, sendReact }) => {
    await sendReact("🚫");

    const msg =
`🚫 *INVASÃO DE PRIVADO (PV) — O QUE FAZER?* 🛡️

Aqui no *Club Casalzaum*, chamar qualquer membro no privado *sem autorização explícita no grupo* é estritamente proibido e gera *banimento imediato*.

Se alguém invadir o seu PV ou te incomodar, siga este passo a passo:

1️⃣ *Não precisa discutir nem dar atenção:* você não deve satisfação a quem desrespeitou a regra.
2️⃣ *Tire print da conversa:* pegue o print mostrando o *número/perfil* da pessoa e o que ela enviou (antes de apagar ou bloquear, se possível).
3️⃣ *Bloqueie o contato:* bloqueie o número imediatamente no WhatsApp para cortar qualquer incômodo.
4️⃣ *Mande o print para os ADMs:* envie o print no privado da moderação / Davi & Mari.

⚖️ *O que acontece depois?*
• A pessoa é *banida na hora* de todos os grupos da comunidade.
• Sua denúncia é tratada com *sigilo absoluto* — ninguém fica sabendo quem denunciou.

📚 *Veja também:* \`${PREFIX}regras\` | \`${PREFIX}privacidade\` | \`${PREFIX}meioliberal\``;

    await sendReply(msg);
  },
};
