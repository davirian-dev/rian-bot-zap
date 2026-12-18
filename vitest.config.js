import { defineConfig } from "vitest/config";

// Arquivos *.property.js rodam so no Vitest; a suite node --test (test:all)
// continua pegando apenas *.test.js, sem colisao.
export default defineConfig({
  test: { include: ["src/test/**/*.property.js"] },
});
