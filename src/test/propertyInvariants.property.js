import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { drawFromDeck } from "../utils/gameDeck.js";
import { nivelDe, xpParaNivel } from "../services/levelingService.js";

let scopeCounter = 0;

describe("invariantes (property-based)", () => {
  it("baralho: ciclo completo nao repete item", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.string({ minLength: 1, maxLength: 8 }), {
          minLength: 2,
          maxLength: 30,
        }),
        (items) => {
          const scope = `prop-${scopeCounter++}`;
          const drawn = items.map(() => drawFromDeck(scope, "jogo", items));
          expect(new Set(drawn).size).toBe(items.length);
          expect([...drawn].sort()).toEqual([...items].sort());
        },
      ),
      { numRuns: 200 },
    );
  });

  it("baralho: primeiro do ciclo novo nao repete o ultimo do anterior", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.string({ minLength: 1, maxLength: 8 }), {
          minLength: 2,
          maxLength: 20,
        }),
        (items) => {
          const scope = `prop2-${scopeCounter++}`;
          let last = "";
          for (let i = 0; i < items.length; i++) {
            last = drawFromDeck(scope, "jogo", items);
          }
          const firstNext = drawFromDeck(scope, "jogo", items);
          expect(firstNext).not.toBe(last);
        },
      ),
      { numRuns: 200 },
    );
  });

  it("XP: custo por nivel sempre positivo e crescente", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 200 }), (n) => {
        expect(xpParaNivel(n)).toBeGreaterThan(0);
        expect(xpParaNivel(n + 1)).toBeGreaterThanOrEqual(xpParaNivel(n));
      }),
      { numRuns: 200 },
    );
  });

  it("XP: nivel nunca regride e progresso fica dentro do nivel", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1000000 }),
        fc.integer({ min: 0, max: 1000000 }),
        (a, b) => {
          const [menor, maior] = a <= b ? [a, b] : [b, a];
          const nMenor = nivelDe(menor);
          const nMaior = nivelDe(maior);
          expect(nMaior.nivel).toBeGreaterThanOrEqual(nMenor.nivel);
          for (const [xp, r] of [[menor, nMenor], [maior, nMaior]]) {
            expect(r.atual).toBeGreaterThanOrEqual(0);
            expect(r.falta).toBeGreaterThan(0);
            expect(r.atual + r.falta).toBe(xpParaNivel(r.nivel));
            expect(xp).toBeGreaterThanOrEqual(r.atual);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
