// Traduz texto (geralmente sinopse em inglês) para português.
// Tenta o endpoint público do Google Translate e, se falhar, o MyMemory.
// Se os dois falharem, devolve o texto original — nunca quebra o comando.
export async function translateToPt(text) {
  const clean = (text || "").trim();
  if (!clean) return clean;

  try {
    const url =
      "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pt-BR&dt=t&q=" +
      encodeURIComponent(clean);
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(10000),
    });
    if (r.ok) {
      const data = await r.json();
      const translated = (data?.[0] || []).map((part) => part?.[0] || "").join("").trim();
      if (translated) return translated;
    }
  } catch {
    // Cai para a próxima fonte.
  }

  try {
    const url =
      "https://api.mymemory.translated.net/get?q=" +
      encodeURIComponent(clean.slice(0, 450)) +
      "&langpair=en|pt-BR";
    const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (r.ok) {
      const data = await r.json();
      const translated = data?.responseData?.translatedText?.trim();
      if (translated && !/QUERY LENGTH LIMIT|INVALID/i.test(translated)) return translated;
    }
  } catch {
    // Sem tradução: usa o original.
  }

  return clean;
}
