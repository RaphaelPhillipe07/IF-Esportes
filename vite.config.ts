import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

/**
 * Base do build de produção.
 * - GitHub Pages (site de projeto): https://<usuario>.github.io/IF-Esportes/
 *   → a base é o nome do repositório, com barras no início e no fim (padrão).
 * - Render Static Site ou domínio próprio: defina BASE_PATH=/ no build.
 */
const PAGES_BASE = '/IF-Esportes/'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  // Modo integrado: /api passa por este proxy no `npm run dev` e no
  // `npm run preview`. Mesma origem para o navegador → o cookie do refresh
  // token é first-party. Padrão: API local (api/, porta 3000). Para testar o
  // build contra a API publicada: API_PROXY_TARGET=https://if-esportes-api.onrender.com
  const apiProxy = {
    '/api': { target: env.API_PROXY_TARGET || 'http://localhost:3000', changeOrigin: true },
  }

  return {
    base: mode === 'production' ? env.BASE_PATH || PAGES_BASE : '/',
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      host: true,
      port: 5173,
      proxy: apiProxy,
    },
    preview: {
      host: true,
      port: 4173,
      proxy: apiProxy,
    },
  }
})
