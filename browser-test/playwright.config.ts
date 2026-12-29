import { defineConfig } from '@playwright/test'
import { API_PORT, WEB_PORT } from './settings.ts'

const web = `http://127.0.0.1:${WEB_PORT}`

export default defineConfig({
  testDir: '.',
  outputDir: '../test-results',
  forbidOnly: !!process.env.CI,
  // The installed Chrome. GitHub's machines have it too.
  use: { baseURL: web, channel: 'chrome', trace: 'retain-on-failure' },
  webServer: [
    { command: 'node server.ts', url: `http://127.0.0.1:${API_PORT}/api/health` },
    {
      // The built pages, the same as online.
      command: `npm run build && npx vite preview --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      cwd: '../web',
      env: { API_URL: `http://127.0.0.1:${API_PORT}` },
      url: web,
    },
  ],
})
