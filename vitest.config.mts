import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": import.meta.dirname, "server-only": `${import.meta.dirname}/tests/empty.ts` } },
  test: { include: ["tests/*.test.ts"], testTimeout: 20_000 },
});
