import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import knowledgeApiHandler from './api/knowledge.js'

/**
 * Runs api/knowledge.js (the same Vercel serverless function used in
 * production) inside the Vite dev server, so `npm run dev` alone exercises
 * the real database code path — no separate `vercel dev` process, and no
 * Vercel account login, which this sandbox can't reach anyway.
 */
function knowledgeApiDevMiddleware() {
  return {
    name: 'knowledge-api-dev-middleware',
    configureServer(server) {
      server.middlewares.use('/api/knowledge', (req, res) => {
        const chunks = []
        req.on('data', (chunk) => chunks.push(chunk))
        req.on('end', async () => {
          req.body = Buffer.concat(chunks).toString('utf-8') || undefined
          const vercelRes = {
            _status: 200,
            status(code) {
              this._status = code
              return this
            },
            setHeader(key, value) {
              res.setHeader(key, value)
            },
            json(payload) {
              res.statusCode = this._status
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(payload))
            },
          }
          try {
            await knowledgeApiHandler(req, vercelRes)
          } catch (e) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: `本機 API 執行失敗：${e.message || e}` }))
          }
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // loadEnv with an empty prefix reads every key in .env, not just VITE_*,
  // so DATABASE_URL reaches process.env for the dev-only API middleware above.
  const env = loadEnv(mode, process.cwd(), '')
  if (env.DATABASE_URL && !process.env.DATABASE_URL) {
    process.env.DATABASE_URL = env.DATABASE_URL
  }

  return {
    plugins: [react(), knowledgeApiDevMiddleware()],
  }
})
