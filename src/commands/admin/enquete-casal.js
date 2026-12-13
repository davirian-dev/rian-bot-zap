import { PREFIX } from "../../config.js";
export default {
  name: "enquete-casal",
  description: "Enquete: casais com os dois no grupo ou só um dos dois",
  commands: ["enquetecasal", "enquete-casal"],
  usage: `${PREFIX}enquetecasal`,
  handle: async ({ sendPoll, sendReply }) => {
    await sendReply("🗳️ *ENQUETE DO CLUB* — responde aí pra gente organizar as fichas e chamar o parceiro(a) de quem tá sozinho no grupo 👇");
    await sendPoll(
      "💑 Como é o seu caso no Club Casalzaum?",
      [
        { optionName: "Casal — estamos os dois no grupo 💑" },
        { optionName: "Casal — só eu (marido) no grupo 🙋‍♂️" },
        { optionName: "Casal — só eu (esposa) no grupo 🙋‍♀️" },
        { optionName: "Solteiro(a) 🔥" },
      ],
      true
    );
  },
};
