import { defineConfig } from '@playwright/test'

// End-to-end tests. They run against the Vite dev server on http://localhost:5173
// and reuse it if it is already running. Uses the system Chrome (channel 'chrome').
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
