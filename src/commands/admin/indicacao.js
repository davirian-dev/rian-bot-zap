import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIX } from "../../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARQUIVO = path.resolve(__dirname, "../../../database/indicacoes-comissao.json");
const COMISSAO = 0.3;

function ler() {
  try { return JSON.parse(fs.readFileSync(ARQUIVO, "utf-8")); } catch (_) { return []; }
}
function salvar(lista) { fs.writeFileSync(ARQUIVO, JSON.stringify(lista, null, 2)); }

export default {
  name: "indicacao",
  description: "Registra indicacao de solteiro pagante e calcula comissao de 30% dos admins",
  commands: ["indicacao", "comissao", "indicacoes"],
  usage: `${PREFIX}indicacao add <quem indicou> <nome do pagante> <67|117> | ${PREFIX}indicacao relatorio | ${PREFIX}indicacao pagar <quem indicou>`,
  handle: async ({ args, fullArgs, sendText, sendErrorReply }) => {
    const acao = (args[0] || "").toLowerCase();
    const lista = ler();

    if (acao === "add") {
      const valor = Number(args[args.length - 1]);
      if (![67, 117].includes(valor) || args.length < 4) {
        return sendErrorReply(`Uso: ${PREFIX}indicacao add <quem indicou> <nome do pagante> <67|117>`);
      }
      const quemIndicou = args[1];
      const pagante = args.slice(2, -1).join(" ");
      const registro = {
        quemIndicou, pagante, valor,
        comissao: Math.round(valor * COMISSAO * 100) / 100,
        data: new Date().toISOString(), pago: false,
      };
      lista.push(registro); salvar(lista);
      return sendText(`✅ Indicação registrada!\n👤 Indicado por: *${quemIndicou}*\n🧍 Pagante: *${pagante}*\n💰 Plano: R$ ${valor},00\n🎁 Comissão (30%): *R$ ${registro.comissao.toFixed(2).replace(".", ",")}*`);
    }

    if (acao === "pagar") {
      const quem = args.slice(1).join(" ").toLowerCase();
      let total = 0, n = 0;
      for (const r of lista) {
        if (!r.pago && r.quemIndicou.toLowerCase() === quem) { r.pago = true; r.pagoEm = new Date().toISOString(); total += r.comissao; n++; }
      }
      salvar(lista);
      return sendText(n ? `💸 *${n} comissão(ões) marcada(s) como paga(s)* para *${args.slice(1).join(" ")}*: R$ ${total.toFixed(2).replace(".", ",")}` : "Nenhuma comissão pendente para esse nome.");
    }

    // relatorio (padrao)
    const pendentes = lista.filter((r) => !r.pago);
    if (!pendentes.length) return sendText("📋 Nenhuma comissão pendente no momento.");
    const porPessoa = {};
    for (const r of pendentes) {
      porPessoa[r.quemIndicou] = porPessoa[r.quemIndicou] || { n: 0, total: 0 };
      porPessoa[r.quemIndicou].n++; porPessoa[r.quemIndicou].total += r.comissao;
    }
    const linhas = Object.entries(porPessoa).map(([nome, v]) =>
      `• *${nome}*: ${v.n} indicação(ões) — *R$ ${v.total.toFixed(2).replace(".", ",")}* a pagar`);
    const totalGeral = pendentes.reduce((s, r) => s + r.comissao, 0);
    return sendText(`📋 *COMISSÕES PENDENTES (30%)*\n\n${linhas.join("\n")}\n\n💰 Total: *R$ ${totalGeral.toFixed(2).replace(".", ",")}*\n\n_Pra marcar como pago: ${PREFIX}indicacao pagar <nome>_`);
  },
};
