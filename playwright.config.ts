import { defineConfig, devices } from '@playwright/test';

const PORT = 3107;
const chrome = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } };

// Needs a build first: npm run build && npm run e2e
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4, // more than this starves the browsers of time to draw
  timeout: 30_000,
  expect: { timeout: 4000 },
  use: { actionTimeout: 4000, baseURL: `http://localhost:${PORT}`, viewport: { width: 1440, height: 900 } },
  projects: [
    { name: 'chromium', testIgnore: /ai\.spec/, use: { ...chrome, } },
    // Firefox makes its own fake microphone sound, which works on machines without audio.
    { name: 'speech', testMatch: /ai\.spec/, use: { trace: 'retain-on-failure', ...devices['Desktop Firefox'], viewport: { width: 1000, height: 700 }, launchOptions: { firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } } } },
    { name: 'firefox', testMatch: /smoke|saving/, use: { ...devices['Desktop Firefox'], viewport: chrome.viewport } },
    { name: 'webkit', testMatch: /smoke|saving/, use: { ...devices['Desktop Safari'], viewport: chrome.viewport } },
  ],
  webServer: { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: true },
});
