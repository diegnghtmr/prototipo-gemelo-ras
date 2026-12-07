import { defineConfig, devices } from "@playwright/test";

const PORT = 5199;

/**
 * Humo de extremo a extremo contra `pnpm dev:mock` (sin backend).
 * Los navegadores no vienen con el proyecto: `pnpm exec playwright install chromium`.
 * Para usar uno ya instalado: `PW_CHANNEL=msedge pnpm e2e` (o `chrome`).
 */
const channel = process.env.PW_CHANNEL;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: {
    command: `pnpm dev:mock --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], channel, viewport: { width: 1280, height: 900 } } },
    { name: "movil-375", use: { ...devices["Desktop Chrome"], channel, viewport: { width: 375, height: 812 } } },
  ],
});
