/**
 * Baralho anti-repetição em memória por grupo e jogo.
 * Garante que nenhum item se repita até todo o baralho ser percorrido,
 * e evita repetir o último item logo após embaralhar novamente.
 */

const decks = new Map();

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function drawFromDeck(scopeId, gameKey, items) {
  if (!Array.isArray(items) || items.length === 0) return "";
  if (items.length === 1) return items[0];

  const key = `${scopeId || "global"}::${gameKey}`;
  let state = decks.get(key);

  if (!state || state.queue.length === 0) {
    const shuffled = shuffle(items);
    if (state?.lastItem && shuffled[0] === state.lastItem && shuffled.length > 1) {
      [shuffled[0], shuffled[shuffled.length - 1]] = [
        shuffled[shuffled.length - 1],
        shuffled[0],
      ];
    }
    state = { queue: shuffled, lastItem: state?.lastItem ?? null };
    decks.set(key, state);
  }

  const next = state.queue.shift();
  state.lastItem = next;
  return next;
}

export function pickVariant(variants) {
  if (!Array.isArray(variants) || variants.length === 0) return "";
  return variants[Math.floor(Math.random() * variants.length)];
}
