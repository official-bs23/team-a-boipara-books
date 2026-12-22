import { defineConfig, devices } from '@playwright/test';

const API_PORT = 3100;
const WEB_PORT = 4173;

/**
 * Starts the demo API in memory with the clock stopped at Tuesday 22 December 2026, 11:00 in Dhaka,
 * and the built web app, which passes /api on to it. Nothing else needs to be running.
 */
export default defineConfig({
  testDir: 'tests',
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${WEB_PORT}`, trace: 'off' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm --prefix ../api run start:demo',
      url: `http://localhost:${API_PORT}/api/v1/health`,
      env: { PORT: String(API_PORT), DEMO_NOW: '2026-12-22T11:00:00+06:00', SEED_PASSWORD: 'demo-password-1' },
      timeout: 180_000,
      reuseExistingServer: false,
    },
    {
      command: `npm --prefix ../web run build && npm --prefix ../web run preview -- --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
      timeout: 180_000,
      reuseExistingServer: false,
    },
  ],
});
