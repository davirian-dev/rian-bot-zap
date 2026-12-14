import { PREFIX } from "../../config.js";

export default {
  name: "feriados",
  description: "Feriados nacionais do ano (BrasilAPI)",
  commands: ["feriados", "feriado"],
  usage: `${PREFIX}feriados ou ${PREFIX}feriados 2027`,
  handle: async ({ fullArgs, sendReply }) => {
    const anoAtual = Number(
      new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric" }).format(new Date())
    );
    const ano = Number((fullArgs || "").trim()) || anoAtual;
    if (ano < 2000 || ano > 2100) return sendReply(`📅 Usa: *${PREFIX}feriados* ou *${PREFIX}feriados 2027*`);

    let lista;
    try {
      const r = await fetch(`https://brasilapi.com.br/api/feriados/v1/${ano}`, {
        headers: { "User-Agent": "ClubCasalzaumBot/1.0 (WhatsApp community bot)" },
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw new Error(String(r.status));
      lista = await r.json();
    } catch {
      return sendReply("📅 Não consegui pegar os feriados agora.");
    }

    const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const proximos = ano === anoAtual ? lista.filter((f) => f.date >= hoje) : lista;
    const mostrar = proximos.length ? proximos : lista;
    const lines = mostrar.map((f) => {
      const [y, m, d] = f.date.split("-");
      return `• ${d}/${m} — ${f.name}${f.weekday ? ` (${f.weekday})` : ""}`;
    });
    return sendReply(
      `📅 *FERIADOS ${ano === anoAtual && proximos.length ? "QUE AINDA VÊM" : `DE ${ano}`}*\n\n${lines.join("\n")}`
    );
  },
};
