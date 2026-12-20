import crypto from 'node:crypto'
import express, { type RequestHandler } from 'express'
import { AppError, handleError, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

export interface AccessLogEntry {
  requestId: string
  method: string
  path: string
  status: number
  durationMs: number
}

// Middleware 1: Gắn X-Request-Id và đo thời gian xử lý bằng hrtime.bigint()
function requestTracing(onLog: (entry: AccessLogEntry) => void): RequestHandler {
  return (req, res, next) => {
    const requestId = req.header('x-request-id') || crypto.randomUUID()
    const startedAt = process.hrtime.bigint()

    res.locals.requestId = requestId
    res.setHeader('X-Request-Id', requestId)

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000
      onLog({
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
      })
    })
    next()
  }
}

// Middleware 2: Guard bảo vệ các route nội bộ bằng X-Api-Key
function requireApiKey(expectedKey: string): RequestHandler {
  return (req, _res, next) => {
    if (req.header('x-api-key') !== expectedKey) {
      return next(new AppError(401, 'Invalid or missing X-Api-Key'))
    }
    next()
  }
}

export function createTracingApp(logs: AccessLogEntry[] = [], apiKey = 'internal-secret') {
  const app = express()

  app.use(requestTracing((entry) => logs.push(entry)))

  app.get('/ping', (_req, res) => {
    res.json({ ok: true, requestId: res.locals.requestId })
  })

  app.get('/internal/metrics', requireApiKey(apiKey), (_req, res) => {
    res.json({ uptimeSec: Math.round(process.uptime()), requestId: res.locals.requestId })
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  const logs: AccessLogEntry[] = []
  const app = createTracingApp(logs)
  app.listen(port, () => {
    console.log(`Tracing Middleware API running at http://localhost:${port}/ping`)
  })
}
