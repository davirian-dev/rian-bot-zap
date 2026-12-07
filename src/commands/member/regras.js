import { PREFIX } from "../../config.js";

export default {
  name: "regras",
  description: "Exibe as regras do grupo Club Casalzaum",
  commands: ["regras", "rules", "regulamento", "termos"],
  usage: `${PREFIX}regras`,

  handle: async ({ sendReply, sendReact }) => {
    await sendReact("📋");

    const msg =
`📋 *REGULAMENTO OFICIAL — CLUB CASALZAUM* 🔞
_Espaço privado estritamente para maiores de 18 anos_

🚫 *1. A REGRA DE OURO — PRIVADO (PV):*
É ESTRITAMENTE PROIBIDO chamar qualquer membro no PV sem autorização explícita no grupo.
👉 *Consequência:* Banimento imediato sem aviso prévio. Se alguém incomodar, bloqueie e mande o print à moderação.

🔒 *2. SEGURANÇA & TRIAGEM ANTI-FAKE:*
Verificação obrigatória para todos os perfis. Casais e mulheres solteiras são isentos; homens solteiros entram mediante triagem + passe.

🤝 *3. CONSENTIMENTO & RESPEITO:*
O "Não" é absoluto e pode ser dito a qualquer momento. Assédio, insistência, falta de educação ou envio de nudes não solicitados geram expulsão sumária.

🤫 *4. SIGILO & PRIVACIDADE ABSOLUTA:*
O que acontece no grupo e nos encontros fica no grupo. Proibido tirar prints, compartilhar mídias ou expor identidade de membros.

⚖️ *5. ISENÇÃO DE RESPONSABILIDADE:*
A moderação atua apenas no ambiente virtual e a triagem serve somente para barrar fakes (não atesta índole ou caráter). Qualquer encontro presencial ou conversa no PV é de responsabilidade exclusiva dos envolvidos.

🛡️ *6. PROTEÇÃO DA CONTA (2FA):*
Ative a *Confirmação em Duas Etapas* no WhatsApp (\`Configurações → Conta → Confirmação em duas etapas\`) para evitar clones e golpes.

📚 *Guias oficiais do Clube:*
• \`${PREFIX}saude\` — Prevenção de IST, PrEP/PEP e cuidado íntimo
• \`${PREFIX}privacidade\` — Guia de proteção no WhatsApp
• \`${PREFIX}meioliberal\` — Entenda o meio liberal e glossário

_Ao permanecer no grupo, você concorda integralmente com estas regras. @casalzaumofc_`;

    await sendReply(msg);
  }
};
