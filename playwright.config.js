import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5215',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node server.js --dev',
    url: 'http://127.0.0.1:5215',
    reuseExistingServer: !process.env.CI,
    env: {
      PORT: '5215',
      HOST: '127.0.0.1',
      CROSSVIA_DATA_DIR: process.env.CROSSVIA_DATA_DIR || '/tmp/crossvia-e2e',
      CROSSVIA_UPDATE_CHECK: 'false',
    },
  },
})
