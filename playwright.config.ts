import { defineConfig, devices } from '@playwright/test';

const PORT = 4329;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'on-first-retry' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // Runs the production build with the offline assistant, so tests need no API key.
    command: 'node dist/server/entry.mjs',
    port: PORT,
    reuseExistingServer: !process.env['CI'],
    env: {
      HOST: '127.0.0.1',
      PORT: String(PORT),
      AI_PROVIDER: 'none',
      ENQUIRY_STORE_PATH: './test-results/enquiries.jsonl',
    },
  },
});
