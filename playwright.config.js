import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/browser',
  use: { channel: 'chrome', baseURL: 'http://127.0.0.1:4173' },
  webServer: {
    command: 'vite --config tests/fixtures/vite.config.js --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4173'
  }
})
