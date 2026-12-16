import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3100);
// Set E2E_BASE_URL (for example https://test.uenable.org) to run against a deployed test site.
const remote = process.env.E2E_BASE_URL;
// Optional: point at a preinstalled Chromium instead of the one Playwright downloads.
const launchOptions = process.env.PW_EXECUTABLE_PATH ? { executablePath: process.env.PW_EXECUTABLE_PATH } : {};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: remote ?? `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    // Small Android phone first: the most common way members will use EnableU.
    { name: "mobile", use: { ...devices["Pixel 5"], channel: process.env.PW_CHANNEL, launchOptions } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL, launchOptions } },
  ],
  webServer: remote ? undefined : {
    command: `pnpm start -p ${port}`,
    url: `http://localhost:${port}/en`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
