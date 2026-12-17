/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Expose on the local network so tablets/phones can open the app.
  server: { host: true },
  preview: { host: true },
  test: { environment: 'node' },
})
