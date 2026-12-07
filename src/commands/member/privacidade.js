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

Estas são as *nossas recomendações* caso você queira manter sua conta e sua privacidade no máximo:

🔒 *1. PROTEÇÕES ATIVADAS NO GRUPO:*
• *Mensagens temporárias (24 horas):* Todas as mensagens do grupo são apagadas automaticamente após 24h, garantindo mais discrição e tranquilidade.
• *Visualização única obrigatória:* Mídias sensíveis no grupo seguem a regra de visualização única.

📱 *2. EVITE ENCHER A MEMÓRIA & GALERIA:*
• *Desative o download automático:* \`WhatsApp → Configurações → Armazenamento e dados → Download automático de mídia\` (desmarque fotos/vídeos no Wi-Fi e dados móveis).
• *Oculte mídias da galeria:* \`Configurações → Conversas → Visibilidade de mídia\` (desative para não salvar fotos/vídeos na galeria do celular).

🔐 *3. PROTEJA SUA CONTA:*
• *Confirmação em duas etapas (2FA):* \`WhatsApp → Configurações → Conta → Confirmação em duas etapas\`. Crie seu PIN de 6 dígitos e nunca compartilhe códigos.
• *Dispositivos conectados:* encerre qualquer sessão que você não reconheça.
• *Bloqueio do app:* ative digital, reconhecimento facial ou senha de tela.

👁️ *4. REFORCE SUA PRIVACIDADE:*
• Limite foto, recado, status e visto por último apenas a contatos ou pessoas escolhidas.
• Restrinja quem pode adicionar você em grupos e confira em \`Configurações → Privacidade → Avançadas\` o bloqueio de mensagens desconhecidas.

⚠️ *5. CUIDADO COM GOLPES & CONTEÚDO:*
• Nunca compartilhe fotos, vídeos, prints ou números de outros membros sem autorização.
• Desconfie de pedidos de dinheiro, códigos ou links estranhos. Bloqueie e avise a moderação com print.

🚫 *6. INVASÃO DE PRIVADO (PV):*
• Ninguém pode te chamar no privado sem autorização prévia no grupo. Se alguém invadir seu PV ou incomodar: *tire print*, *bloqueie* e *mande o print para os ADMs* (banimento imediato com sigilo). Use \`${PREFIX}pv\` para ver o passo a passo.

_Segurança é responsabilidade compartilhada. @casalzaumofc_`;

    await sendReply(msg);
  },
};
