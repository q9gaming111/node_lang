import type { Server } from 'node:http'
import express from 'express'
import { z } from 'zod'
import { handleError, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

export function createHealthShutdownApp() {
  const app = express()
  let shuttingDown = false

  app.get('/health/live', (_req, res) => {
    res.status(200).json({ status: 'alive' })
  })

  // Readiness probe trả 503 khi server đang bắt đầu shutdown để Load Balancer ngừng gửi traffic mới
  app.get('/health/ready', (_req, res) => {
    if (shuttingDown) {
      return res.status(503).json({ status: 'draining' })
    }
    res.status(200).json({ status: 'ready' })
  })

  app.get('/slow', async (_req, res) => {
    await new Promise((r) => setTimeout(r, 150))
    res.json({ completed: true })
  })

  app.use(missingRoute)
  app.use(handleError)

  return {
    app,
    markShuttingDown: () => {
      shuttingDown = true
    },
  }
}

export function attachGracefulShutdown(
  server: Server,
  markShuttingDown: () => void,
  onCleanup: () => Promise<void> = async () => {}
) {
  let closing = false

  const shutdown = async (signal: string) => {
    if (closing) return
    closing = true
    markShuttingDown()
    console.log(`Received ${signal}: draining active connections...`)

    const forceTimer = setTimeout(() => process.exit(1), 10_000)
    forceTimer.unref()

    server.close(async () => {
      await onCleanup()
      clearTimeout(forceTimer)
      console.log('HTTP server & resources closed cleanly.')
      process.exit(0)
    })
  }

  process.on('SIGTERM', () => void shutdown('SIGTERM'))
  process.on('SIGINT', () => void shutdown('SIGINT'))
}

if (isMain(import.meta.url)) {
  const env = envSchema.parse(process.env)
  const { app, markShuttingDown } = createHealthShutdownApp()
  const server = app.listen(env.PORT, () => {
    console.log(`Production server (${env.NODE_ENV}) running at http://localhost:${env.PORT}/health/ready`)
  })
  attachGracefulShutdown(server, markShuttingDown)
}
