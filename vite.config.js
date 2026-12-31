import fs from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Tunable game values, baked into the bundle at build time so nothing fetches .config.json from the browser. */
const gameConfig = JSON.parse(fs.readFileSync('./.config.json', 'utf8'))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: { __GAME_CONFIG__: JSON.stringify(gameConfig) },
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '.config.json'] },
  },
  test: {
    environment: 'node',
    fileParallelism: false,
  },
})
