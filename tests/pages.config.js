import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4183/Gamr/'
export default defineConfig({
  testMatch: 'pages.spec.js',
  use: { channel: 'chrome', baseURL },
  webServer: {
    command: 'python3 -m http.server 4183 --bind 127.0.0.1 --directory ../release/preview',
    url: baseURL,
    stderr: 'ignore'
  }
})
