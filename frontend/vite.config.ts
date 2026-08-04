import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const basePath = env.VITE_BASE_PATH || '/email'
  const apiPrefix = env.VITE_API_BASE_URL || '/email-backend'

  return {
    plugins: [
      react(),
      {
        name: 'base-redirect',
        configureServer(server) {
          const base = basePath.endsWith('/') ? basePath : `${basePath}/`
          const stripped = base.slice(0, -1)
          server.middlewares.use((req, res, next) => {
            const url = req.url ?? '/'
            if (url === stripped || url.startsWith(stripped + '?')) {
              res.writeHead(302, { Location: base })
              res.end()
              return
            }
            next()
          })
        },
      },
    ],
    base: basePath.endsWith('/') ? basePath : `${basePath}/`,
    server: {
      port: 5173,
      proxy: {
        [apiPrefix]: {
          target: 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  }
})
