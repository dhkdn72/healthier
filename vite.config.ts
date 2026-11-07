import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import type { Plugin } from 'vite'

/**
 * 로컬 개발 서버에서도 /api/foods 가 동작하게 하는 미들웨어.
 * 배포(Vercel)에서는 api/foods.ts 가 서버리스 함수로 실행되므로 이 플러그인은 개발 때만 쓰인다.
 */
function localApi(): Plugin {
  return {
    name: 'healthier-local-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/foods', async (req, res) => {
        try {
          const mod = (await server.ssrLoadModule('/api/foods.ts')) as {
            GET: (request: Request) => Promise<Response>
          }
          const response = await mod.GET(new Request(new URL(req.originalUrl ?? req.url ?? '/', 'http://localhost')))
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(await response.text())
        } catch (err) {
          res.statusCode = 500
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: 'local_api_error', message: (err as Error).message }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // VITE_ 로 시작하지 않는 서버 전용 값(예: DATA_GO_KR_SERVICE_KEY)을 개발 서버 process.env 에 넣는다.
  // (브라우저 번들에는 VITE_ 값만 들어가므로 인증키가 노출되지 않는다)
  const env = loadEnv(mode, process.cwd(), '')
  if (env.DATA_GO_KR_SERVICE_KEY && !process.env.DATA_GO_KR_SERVICE_KEY) {
    process.env.DATA_GO_KR_SERVICE_KEY = env.DATA_GO_KR_SERVICE_KEY
  }

  return {
    plugins: [react(), tailwindcss(), localApi()],
  }
})
