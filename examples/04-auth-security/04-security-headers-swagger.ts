import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import swaggerUi from 'swagger-ui-express'
import { handleError, jsonBody, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

export const openApiSpec = {
  openapi: '3.0.3',
  info: { title: 'Node.js Backend Security Demo API', version: '1.0.0' },
  paths: {
    '/public/status': {
      get: {
        summary: 'Kiểm tra trạng thái dịch vụ (có Rate Limit)',
        responses: {
          '200': { description: 'OK' },
          '429': { description: 'Too Many Requests' },
        },
      },
    },
  },
}

/**
 * Kết hợp Helmet (Security Headers), CORS whitelist, Rate Limiting (429) và Swagger UI (/api-docs).
 */
export function createSecuritySwaggerApp(maxRequestsPerMinute = 5) {
  const app = express()

  app.use(helmet())
  app.use(cors({ origin: ['http://localhost:4321', 'http://localhost:3000'] }))
  app.use(jsonBody())

  const limiter = rateLimit({
    windowMs: 60_000,
    limit: maxRequestsPerMinute,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests, please retry later' },
  })

  app.get('/openapi.json', (_req, res) => res.json(openApiSpec))
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec))

  app.get('/public/status', limiter, (_req, res) => {
    res.json({ status: 'healthy', securedBy: ['helmet', 'cors', 'rate-limit'] })
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createSecuritySwaggerApp().listen(port, () => {
    console.log(`Security & Swagger API running at http://localhost:${port}/api-docs`)
  })
}
