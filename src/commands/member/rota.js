import { PREFIX } from "../../config.js";

const UA = "ClubCasalzaumBot/1.0 (WhatsApp community bot)";
const cache = new Map();

async function geocode(place) {
  const key = place.toLowerCase();
  if (cache.has(key)) return cache.get(key);
  const r = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(place)}`,
    { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) }
  );
  if (!r.ok) throw new Error(String(r.status));
  const data = await r.json();
  const result = data?.[0]
    ? { lat: Number(data[0].lat), lon: Number(data[0].lon), name: data[0].display_name }
    : null;
  if (cache.size > 200) cache.clear();
  cache.set(key, result);
  return result;
}

export default {
  name: "rota",
  description: "Distância e tempo de carro entre dois lugares (OpenStreetMap)",
  commands: ["rota", "distancia"],
  usage: `${PREFIX}rota Salvador - Lauro de Freitas`,
  handle: async ({ fullArgs, sendReply }) => {
    const parts = (fullArgs || "").split(/\s+-\s+|\s+para\s+/i).map((p) => p.trim()).filter(Boolean);
    if (parts.length !== 2) {
      return sendReply(`🗺️ Usa: *${PREFIX}rota origem - destino*\nEx.: *${PREFIX}rota Salvador - Lauro de Freitas*`);
    }
    let origem;
    let destino;
    try {
      origem = await geocode(parts[0]);
      destino = await geocode(parts[1]);
    } catch {
      return sendReply("🗺️ Não consegui localizar um dos lugares agora.");
    }
    if (!origem) return sendReply(`🗺️ Não achei *${parts[0]}*. Tenta com cidade/UF, ex.: Salvador, BA`);
    if (!destino) return sendReply(`🗺️ Não achei *${parts[1]}*. Tenta com cidade/UF, ex.: Lauro de Freitas, BA`);

    let route;
    try {
      const r = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${origem.lon},${origem.lat};${destino.lon},${destino.lat}?overview=false`,
        { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) }
      );
      if (!r.ok) throw new Error(String(r.status));
      route = (await r.json())?.routes?.[0];
    } catch {
      return sendReply("🗺️ Não consegui calcular a rota agora.");
    }
    if (!route) return sendReply("🗺️ Sem rota de carro entre esses lugares.");

    const km = route.distance / 1000;
    const min = Math.round(route.duration / 60);
    const tempo = min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}` : `${min} min`;
    const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(parts[0])}&destination=${encodeURIComponent(parts[1])}`;
    return sendReply(
      `🗺️ *${parts[0]} → ${parts[1]}*\n` +
        `🚗 ${km.toFixed(1).replace(".", ",")} km • ⏱️ ~${tempo} de carro\n` +
        `🔗 ${mapsUrl}\n` +
        `_(tempo sem trânsito, via OpenStreetMap)_`
    );
  },
};
