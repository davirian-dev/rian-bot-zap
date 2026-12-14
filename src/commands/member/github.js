import { PREFIX } from "../../config.js";

async function fetchJson(url) {
  const r = await fetch(url, {
    headers: { "User-Agent": "ClubCasalzaumBot/1.0 (WhatsApp community bot)", Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

function dataPt(iso) {
  return iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "?";
}

export default {
  name: "github",
  description: "Ficha de repositório ou usuário do GitHub",
  commands: ["github", "repo"],
  usage: `${PREFIX}github facebook/react ou ${PREFIX}github torvalds`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "");
    if (!query || /\s/.test(query)) {
      return sendReply(`💻 Usa: *${PREFIX}github usuario/repo*\nEx.: *${PREFIX}github facebook/react*`);
    }

    try {
      if (query.includes("/")) {
        const repo = await fetchJson(`https://api.github.com/repos/${query}`);
        const text =
          `💻 *${repo.full_name}*\n` +
          (repo.description ? `${repo.description}\n` : "") +
          `⭐ ${repo.stargazers_count.toLocaleString("pt-BR")} • 🍴 ${repo.forks_count.toLocaleString("pt-BR")} forks\n` +
          `🗣️ ${repo.language || "—"} • Último push: ${dataPt(repo.pushed_at)}\n` +
          `🔗 ${repo.html_url}`;
        const image = repo.owner?.avatar_url;
        if (image && sendImageFromURL) {
          try { return await sendImageFromURL(image, text); } catch { /* texto abaixo */ }
        }
        return sendReply(text);
      }
      const user = await fetchJson(`https://api.github.com/users/${query}`);
      const text =
        `💻 *${user.name || user.login}* (@${user.login})\n` +
        (user.bio ? `${user.bio}\n` : "") +
        `📦 ${user.public_repos} repositórios públicos • 👥 ${user.followers.toLocaleString("pt-BR")} seguidores\n` +
        `🔗 ${user.html_url}`;
      if (user.avatar_url && sendImageFromURL) {
        try { return await sendImageFromURL(user.avatar_url, text); } catch { /* texto abaixo */ }
      }
      return sendReply(text);
    } catch {
      return sendReply(`💻 Não achei *${query}* no GitHub (ou limite de consultas atingido).`);
    }
  },
};
