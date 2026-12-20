import crypto from 'node:crypto'
import express, { type RequestHandler } from 'express'
import { z } from 'zod'
import { AppError, handleError, jsonBody, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

interface SavedResponse {
  status: number
  body: unknown
}

const paymentSchema = z.object({
  orderId: z.string().min(2),
  amount: z.number().positive(),
})

/**
 * Middleware Idempotency-Key:
 * Khi mạng chập chờn khiến client gửi lại POST /payments cùng Idempotency-Key,
 * server trả lại đúng kết quả giao dịch ban đầu thay vì trừ tiền 2 lần.
 */
export function createIdempotentPaymentsApp() {
  const app = express()
  const processedKeys = new Map<string, SavedResponse>()
  const ledger: Array<{ paymentId: string; orderId: string; amount: number }> = []

  const idempotencyGuard: RequestHandler = (req, res, next) => {
    const key = req.header('idempotency-key')?.trim()
    if (!key) return next(new AppError(400, 'Missing Idempotency-Key header'))

    const existing = processedKeys.get(key)
    if (existing) {
      res.setHeader('X-Idempotent-Replayed', 'true')
      return res.status(existing.status).json(existing.body)
    }

    const originalJson = res.json.bind(res)
    res.json = ((body: unknown) => {
      processedKeys.set(key, { status: res.statusCode, body })
      return originalJson(body)
    }) as typeof res.json

    next()
  }

  app.use(jsonBody())

  app.post('/payments', idempotencyGuard, (req, res) => {
    const input = paymentSchema.parse(req.body)
    const record = {
      paymentId: crypto.randomUUID(),
      orderId: input.orderId,
      amount: input.amount,
    }
    ledger.push(record)
    res.status(201).json(record)
  })

  app.get('/payments/count', (_req, res) => {
    res.json({ totalCharged: ledger.length })
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createIdempotentPaymentsApp().listen(port, () => {
    console.log(`Idempotent Payments API listening on http://localhost:${port}/payments`)
  })
}
