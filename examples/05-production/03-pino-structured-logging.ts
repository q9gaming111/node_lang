import crypto from 'node:crypto'
import { Writable } from 'node:stream'
import express from 'express'
import pino from 'pino'
import { handleError, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

/**
 * Structured JSON Logging với Pino:
 * - Gắn requestId vào child logger cho từng request.
 * - Tự động redact (ẩn) các trường nhạy cảm như authorization, password, cookie.
 */
export function createPinoLogger(destination?: Writable) {
  return pino(
    {
      level: process.env.LOG_LEVEL ?? 'info',
      redact: {
        paths: ['req.headers.authorization', 'req.headers.cookie', 'password'],
        censor: '[REDACTED]',
      },
      base: { service: 'nodejs-be-api' },
    },
    destination
  )
}

export function createStructuredLoggingApp(destination?: Writable) {
  const logger = createPinoLogger(destination)
  const app = express()

  app.use((req, res, next) => {
    const requestId = req.header('x-request-id') || crypto.randomUUID()
    const reqLog = logger.child({ requestId })
    res.locals.log = reqLog
    res.setHeader('X-Request-Id', requestId)

    const start = process.hrtime.bigint()
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000
      reqLog.info(
        {
          req: { method: req.method, url: req.originalUrl, headers: req.headers },
          res: { statusCode: res.statusCode },
          durationMs: Number(durationMs.toFixed(2)),
        },
        'http_request_completed'
      )
    })
    next()
  })

  app.get('/payments', (_req, res) => {
    res.locals.log.info({ password: 'super-secret-password' }, 'processing_payment_query')
    res.json({ ok: true })
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createStructuredLoggingApp().listen(port, () => {
    console.log(`Pino Structured Logging API listening on http://localhost:${port}/payments`)
  })
}
