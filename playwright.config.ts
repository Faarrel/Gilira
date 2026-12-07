import { defineConfig, devices } from '@playwright/test';
import { E2E } from './e2e/konstanta.ts';

const url = `http://localhost:${E2E.port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: '*.e2e.ts', // keeps Vitest from picking these up
  fullyParallel: false,
  workers: 1, // the tests share one server and one database
  retries: 0,
  reporter: 'list',
  use: { baseURL: url, ...devices['Desktop Chrome'], trace: 'retain-on-failure' },
  webServer: {
    // Production build against a fresh database.
    command: 'npm run build && node e2e/siapkan.ts && node dist/server/entry.mjs',
    url: `${url}/contoh/masuk`,
    env: { PORT: String(E2E.port), DATABASE_PATH: './data/e2e.db' },
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
