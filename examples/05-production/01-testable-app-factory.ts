import express from 'express'
import { z } from 'zod'
import { AppError, handleError, jsonBody, missingRoute, numericId } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

const orderSchema = z.object({
  product: z.string().trim().min(2),
  quantity: z.number().int().min(1).max(50),
})

/**
 * Tách riêng app factory khỏi server.listen() giúp Supertest gọi thẳng app trong bộ nhớ
 * mà không cần mở cổng cố định hay lo xung đột port khi chạy test song song.
 */
export function createTestableOrdersApp(apiToken = 'test-bearer-token') {
  const app = express()
  const orders: Array<{ id: number; product: string; quantity: number }> = []

  app.use(jsonBody())

  app.get('/orders', (_req, res) => {
    res.json({ items: orders })
  })

  app.post('/orders', (req, res) => {
    if (req.header('authorization') !== `Bearer ${apiToken}`) {
      throw new AppError(401, 'Unauthorized')
    }
    const data = orderSchema.parse(req.body)
    const created = { id: orders.length + 1, ...data }
    orders.push(created)
    res.status(201).json(created)
  })

  app.get('/orders/:id', (req, res) => {
    const id = numericId.parse(req.params.id)
    const found = orders.find((o) => o.id === id)
    if (!found) throw new AppError(404, 'Order not found')
    res.json(found)
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createTestableOrdersApp().listen(port, () => {
    console.log(`Testable Orders API running at http://localhost:${port}/orders`)
  })
}
