import { PREFIX } from "../../config.js";
import { fetchUpcomingSalvadorEvent } from "../../services/dailyNewsDigest.js";

export default {
  name: "eventos",
  description: "Mostra o próximo grande evento em Salvador e região para a galera combinar de ir",
  commands: ["eventos", "agendassa", "rolessa", "proximoevento"],
  usage: `${PREFIX}eventos`,

  handle: async ({ sendReply, sendReact }) => {
    await sendReact("🎉");

    const ev = await fetchUpcomingSalvadorEvent([]);
    if (!ev) {
      await sendReply(
        "📍 No momento não encontrei um novo evento grande listado em Salvador/região. Bora trocar ideia aqui no grupo pra combinar o próximo rolê! 🥂",
      );
      return;
    }

    const sourceTag = ev.summary ? ` _(${ev.summary})_` : "";
    const msg = [
      "🎉 *PRÓXIMO EVENTO EM SALVADOR & REGIÃO — CLUB CASALZAUM*",
      "",
      `🔥 *${ev.title}*${sourceTag}`,
      ev.original_url ? `🔗 ${ev.original_url}` : "",
      "",
      "🥂 _Quem anima colar e reunir a galera do Club? Comenta aí pra combinar!_",
    ]
      .filter(Boolean)
      .join("\n");

    await sendReply(msg);
  },
};
