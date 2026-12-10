import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    // Browser-visible env, by exact name (see src/app/env.ts). Never add a secret here: anything
    // matching these names is inlined into the public bundle.
    envPrefix: ['PRIVY_APP_ID', 'PRIVY_CLIENT_ID', 'WALLETCONNECT_PROJECT_ID', 'SOLANA_RPC_URL', 'BACKEND_API_URL'],
    // Two pages: the marketing site (/) and the signed-in dashboard (/app/).
    build: {
      rolldownOptions: {
        input: {
          main: fileURLToPath(new URL('./index.html', import.meta.url)),
          app: fileURLToPath(new URL('./app/index.html', import.meta.url)),
        },
      },
    },
    server: {
      // Same-origin API in dev: /api/* → the Bun backend (no CORS, key stays server-side).
      proxy: {
        '/api': { target: env.API_PROXY_TARGET || 'http://localhost:8787', changeOrigin: true },
        '/health': { target: env.API_PROXY_TARGET || 'http://localhost:8787', changeOrigin: true },
      },
    },
  }
})
