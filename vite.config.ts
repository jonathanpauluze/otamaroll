/// <reference types="vitest/config" />
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// HTTPS=1 (npm run dev:https) serves over https with a self-signed certificate:
// phones/tablets only allow the microphone on secure origins.
const https = process.env.HTTPS === '1'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), ...(https ? [basicSsl()] : [])],
  // Expose on the local network so tablets/phones can open the app.
  server: { host: true },
  preview: { host: true },
  test: { environment: 'node' },
})
