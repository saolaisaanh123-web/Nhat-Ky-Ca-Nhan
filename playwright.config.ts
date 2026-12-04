import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://127.0.0.1:4173', launchOptions: process.env.ARCHIVE_CHROMIUM ? { executablePath: process.env.ARCHIVE_CHROMIUM } : undefined },
  projects: [
    { name: 'iPhone viewport', use: { ...devices['iPhone SE'], browserName: 'chromium' } },
    { name: 'Android viewport', use: { ...devices['Pixel 5'] } },
  ],
  webServer: { command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: false },
})
