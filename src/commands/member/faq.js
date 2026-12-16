import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { isAdmin } from "../../middlewares/index.js";
import {
  adicionarFaq,
  buscarFaq,
  listarFaq,
  removerFaq,
} from "../../services/iaLocal.js";

export default {
  name: "faq",
  description: "Perguntas frequentes do grupo/negócio: listar, buscar, adicionar e remover",
  commands: ["faq", "perguntas"],
  usage: `${PREFIX}faq | ${PREFIX}faq <termo> | ${PREFIX}faq add pergunta = resposta | ${PREFIX}faq remover <n>`,
  handle: async ({ args, fullArgs, remoteJid, isGroup, userLid, socket, prefix, sendReply, sendSuccessReply }) => {
    const p = prefix || PREFIX;
    const acao = String(args[0] || "").trim().toLowerCase();

    if (acao === "add" || acao === "adicionar") {
      if (isGroup && !(await isAdmin({ remoteJid, userLid, socket }))) {
        throw new InvalidParameterError("Só admin do grupo cadastra pergunta no FAQ.");
      }
      const texto = fullArgs.replace(/^\S+\s*/, "");
      const [pergunta, ...resto] = texto.split("=");
      const resposta = resto.join("=").trim();
      if (!pergunta?.trim() || !resposta) {
        throw new InvalidParameterError(`Use: ${p}faq add pergunta = resposta`);
      }
      const total = adicionarFaq(remoteJid, pergunta.trim(), resposta);
      return sendSuccessReply(`Pergunta cadastrada no FAQ (${total} no total). Veja com ${p}faq`);
    }

    if (acao === "remover" || acao === "apagar" || acao === "del") {
      if (isGroup && !(await isAdmin({ remoteJid, userLid, socket }))) {
        throw new InvalidParameterError("Só admin do grupo remove pergunta do FAQ.");
      }
      const removida = removerFaq(remoteJid, Number(args[1]));
      if (!removida) throw new InvalidParameterError(`Número inválido. Veja a lista com ${p}faq`);
      return sendSuccessReply(`Removida do FAQ: ${removida.pergunta}`);
    }

    const lista = listarFaq(remoteJid);
    if (!lista.length) {
      return sendReply(
        `❓ Ainda não tem FAQ cadastrado aqui.\nAdmin cadastra com: *${p}faq add pergunta = resposta*`,
      );
    }

    if (fullArgs?.trim()) {
      const achada = buscarFaq(remoteJid, fullArgs.trim());
      if (achada) return sendReply(`❓ *${achada.pergunta}*\n💬 ${achada.resposta}`);
      return sendReply(`Não achei isso no FAQ. Veja tudo com *${p}faq*`);
    }

    return sendReply(
      `❓ *PERGUNTAS FREQUENTES*\n\n` +
        lista.map((item, i) => `*${i + 1}.* ${item.pergunta}\n💬 ${item.resposta}`).join("\n\n"),
    );
  },
};
