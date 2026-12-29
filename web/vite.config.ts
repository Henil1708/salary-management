import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  // On Vercel, vercel.json forwards /api instead.
  server: { proxy: { '/api': process.env.API_URL ?? 'http://127.0.0.1:3000' } },
  test: { environment: 'jsdom', setupFiles: './test/setup.ts' },
})
