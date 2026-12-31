import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// HTTPS=1 (npm run dev:https) serves over https with a self-signed certificate:
// phones/tablets only allow the microphone on secure origins.
const https = process.env.HTTPS === '1'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    ...(https ? [basicSsl()] : []),
    {
      name: 'otamaroll-offline',
      apply: 'build',
      writeBundle({ dir }, bundle) {
        if (!dir) return
        const worker = readFileSync('pwa/worker.js', 'utf8')
        const files = [
          ...Object.keys(bundle).filter(name => !name.endsWith('.map')),
          'manifest.webmanifest', 'favicon.svg', 'apple-touch-icon.png',
          'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'logo.svg', 'logo-dark.svg',
        ].sort()
        const paths = files.map(name => name === 'index.html' ? '/' : '/' + name)
        const assets = JSON.stringify(paths)
        const hash = createHash('sha256').update(worker).update(assets)
        for (const file of files) hash.update(readFileSync(join(dir, file)))
        writeFileSync(join(dir, 'sw.js'), `const BUILD_ID = '${hash.digest('hex')}', ASSETS = ${assets}\n${worker}`)
      },
    },
  ],
  // Expose on the local network so tablets/phones can open the app.
  server: { host: true },
  preview: { host: true },
  test: { environment: 'node' },
})
