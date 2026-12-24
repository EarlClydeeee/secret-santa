import { defineConfig } from "@playwright/test";

const baseURL = `http://localhost:${process.env.APP_PORT ?? 3000}`;

// Run with `npm run test:e2e` after `npm run build`.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 5,
  timeout: 90_000,
  use: { baseURL, viewport: { width: 390, height: 844 }, locale: "en-US" },
  webServer: { command: `npx next start -p ${process.env.APP_PORT ?? 3000}`, url: baseURL, timeout: 60_000 },
});
