import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'e2e', timeout: 90_000, expect: { timeout: 8000 },
  use: { baseURL: 'http://localhost:5173', launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined } },
  webServer: { command: 'npx vite --port 5173 --strictPort', url: 'http://localhost:5173' },
})
