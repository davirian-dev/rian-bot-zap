import { PREFIX } from "../../config.js";

export default {
  name: "privacidade",
  description: "Guia oficial de proteção e privacidade no WhatsApp para membros do Club Casalzaum",
  commands: ["privacidade", "seguranca", "2fa", "protecao"],
  usage: `${PREFIX}privacidade`,

  handle: async ({ sendReply, sendReact }) => {
    await sendReact("🛡️");

    const msg =
`🛡️ *PROTEÇÃO & PRIVACIDADE NO WHATSAPP — CLUB CASALZAUM*

Revise suas configurações para manter sua conta e sua privacidade blindadas:

🔒 *1. PROTEÇÕES ATIVADAS NO GRUPO:*
• Privacidade avançada do chat ativada.
• Salvamento automático de mídias na galeria desativado.
• Meta AI e exportação do chat bloqueadas.

📱 *2. PROTEJA SUA CONTA:*
• *Confirmação em duas etapas (2FA):* \`WhatsApp → Configurações → Conta → Confirmação em duas etapas\`. Crie seu PIN de 6 dígitos e nunca compartilhe códigos.
• *Dispositivos conectados:* encerre qualquer sessão que você não reconheça.
• *Bloqueio do app:* ative digital, reconhecimento facial ou senha de tela.

👁️ *3. REFORCE SUA PRIVACIDADE:*
• Limite foto, recado, status e visto por último apenas a contatos ou pessoas escolhidas.
• Restrinja quem pode adicionar você em grupos e confira em \`Configurações → Privacidade → Avançadas\` o bloqueio de mensagens desconhecidas.

⚠️ *4. CUIDADO COM GOLPES & CONTEÚDO:*
• Nunca compartilhe fotos, vídeos, prints ou números de outros membros sem autorização.
• Desconfie de pedidos de dinheiro, códigos ou links estranhos. Bloqueie e avise a moderação com print.

_Segurança é responsabilidade compartilhada. @casalzaumofc_`;

    await sendReply(msg);
  },
};
