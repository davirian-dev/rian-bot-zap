import { PREFIX } from "../../config.js";
import { translateToPt } from "../../utils/translatePt.js";

const TYPES = {
  normal: "Normal", fire: "Fogo", water: "Água", electric: "Elétrico", grass: "Planta",
  ice: "Gelo", fighting: "Lutador", poison: "Veneno", ground: "Terra", flying: "Voador",
  psychic: "Psíquico", bug: "Inseto", rock: "Pedra", ghost: "Fantasma", dragon: "Dragão",
  dark: "Sombrio", steel: "Aço", fairy: "Fada",
};
const STATS = { hp: "HP", attack: "Ataque", defense: "Defesa", "special-attack": "Atq. Esp.", "special-defense": "Def. Esp.", speed: "Velocidade" };

async function fetchJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export default {
  name: "pokemon",
  description: "Ficha de Pokémon com sprite, tipos e status",
  commands: ["pokemon", "pokedex"],
  usage: `${PREFIX}pokemon pikachu`,
  handle: async ({ fullArgs, sendReply, sendImageFromURL }) => {
    const query = (fullArgs || "").trim().toLowerCase().replace(/\s+/g, "-");
    if (!query) return sendReply(`⚡ Usa: *${PREFIX}pokemon nome*\nEx.: *${PREFIX}pokemon pikachu*`);

    let poke;
    let species;
    try {
      poke = await fetchJson(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(query)}`);
      species = await fetchJson(poke.species.url).catch(() => null);
    } catch {
      return sendReply(`⚡ Pokémon *${query}* não encontrado. Confere o nome em inglês, ex.: *${PREFIX}pokemon charizard*`);
    }

    const types = poke.types.map((t) => TYPES[t.type.name] || t.type.name).join(" / ");
    const stats = poke.stats.map((s) => `${STATS[s.stat.name] || s.stat.name} ${s.base_stat}`).join(" • ");
    const flavor = species?.flavor_text_entries?.find((f) => f.language.name === "en")?.flavor_text
      ?.replace(/[\n\f]/g, " ")
      .trim();
    const description = flavor ? await translateToPt(flavor) : "";
    const name = poke.name.charAt(0).toUpperCase() + poke.name.slice(1);

    const text =
      `⚡ *${name}* (#${poke.id})\n` +
      `🏷️ Tipo: ${types}\n` +
      `📏 ${(poke.height / 10).toFixed(1)} m • ⚖️ ${(poke.weight / 10).toFixed(1)} kg\n` +
      `📊 ${stats}` +
      (species?.is_legendary ? `\n🌟 Lendário` : species?.is_mythical ? `\n🌟 Mítico` : "") +
      (description ? `\n\n📖 ${description}` : "");

    const image =
      poke.sprites?.other?.["official-artwork"]?.front_default || poke.sprites?.front_default;
    if (image && sendImageFromURL) {
      try {
        return await sendImageFromURL(image, text);
      } catch {
        // Se o sprite falhar, manda só o texto.
      }
    }
    return sendReply(text);
  },
};
