import { PREFIX } from "../../config.js";

export default {
  name: "comofunciona",
  description: "Explica o que é a Portaria de Espera e como entrar no Grupo Principal do Club Casalzaum",
  commands: ["comofunciona", "principal", "grupoprincipal"],
  usage: `${PREFIX}comofunciona`,

  handle: async ({ sendReply, sendReact }) => {
    await sendReact("🚪");

    const msg =
`🚪 *O QUE É A PORTARIA E COMO ENTRAR NO GRUPO PRINCIPAL?* 👑

Se você acabou de chegar aqui na *Portaria de Espera*, calma que é bem simples:

📌 *1. O QUE É ESTE GRUPO?*
A *Portaria* é apenas a nossa recepção de segurança (sala de espera) para barrar perfis fakes. Os papos, prévias e encontros acontecem lá dentro nos *12 grupos temáticos* e no *Grupo Principal*!

✅ *2. COMO ENTRAR NO GRUPO PRINCIPAL:*
1️⃣ Envie sua *ficha de triagem* no privado (PV) da moderação / Davi & Mari.
2️⃣ Mande a *verificação rápida anti-fake* no PV: uma foto simples fazendo 👍 OU um áudio de 5 segundos dizendo seu nome e cidade.
   • *Casais, Mulheres Solteiras e Criadores(as) de Conteúdo (homem ou mulher):* entrada 100% gratuita! *(Regra de casal: o casal entra junto — se apenas o esposo entrar sozinho, entra como Homem Solteiro e paga o passe; se a esposa entrar sozinha, OK).*
   • *Homem Solteiro com amiga (solteira):* isento de taxa, mas a permanência dele depende da dela (se a amiga sair, ele também sai).
   • *Homens Solteiros (comuns):* entrada mediante triagem + passe (digite \`${PREFIX}planos\`).

⏳ *3. E DEPOIS QUE EU MANDAR?*
É só aguardar aqui na Portaria! A aprovação é feita *manualmente* pelo Davi e pela moderação, que colocam vocês direto nos grupos principais.

📚 *Guias úteis:* \`${PREFIX}regras\` | \`${PREFIX}pv\` | \`${PREFIX}saude\` | \`${PREFIX}privacidade\` | \`${PREFIX}meioliberal\``;

    await sendReply(msg);
  },
};
