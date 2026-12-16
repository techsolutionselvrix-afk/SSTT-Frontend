import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  timeout: 90000,
  expect: { timeout: 5000 },
  use: { baseURL: 'http://127.0.0.1:4187', reducedMotion: 'reduce', viewport: { width: 1440, height: 940 } },
  globalSetup: './tests/server.ts',
  workers: 2,
})
