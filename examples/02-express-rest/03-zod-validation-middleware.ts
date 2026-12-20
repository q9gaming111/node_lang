import express, { type RequestHandler } from 'express'
import { z } from 'zod'
import { handleError, jsonBody, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

const createOrderSchema = z.object({
  customerEmail: z.email(),
  items: z
    .array(
      z.object({
        sku: z.string().trim().min(2).max(32),
        quantity: z.number().int().min(1).max(99),
        unitPrice: z.number().positive(),
      })
    )
    .min(1),
})

// Middleware tái sử dụng để validate req.body với bất kỳ Zod schema nào
function validateBody<T extends z.ZodType>(schema: T): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      })
    }
    res.locals.validatedBody = parsed.data
    next()
  }
}

export function createValidatedOrdersApp() {
  const app = express()
  app.use(jsonBody())

  app.post('/orders', validateBody(createOrderSchema), (_req, res) => {
    const data = res.locals.validatedBody as z.infer<typeof createOrderSchema>
    const totalAmount = data.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
    res.status(201).json({
      customerEmail: data.customerEmail,
      itemCount: data.items.length,
      totalAmount,
    })
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createValidatedOrdersApp().listen(port, () => {
    console.log(`Zod Validation API listening on http://localhost:${port}/orders`)
  })
}
