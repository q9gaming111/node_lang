import express, { type RequestHandler } from 'express'
import { handleError, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

interface Bucket {
  tokens: number
  lastRefillMs: number
}

/**
 * Thuật toán Token Bucket Rate Limiter:
 * Cho phép burst tối đa `capacity` request, sau đó nạp lại đều đặn `refillPerSec` token mỗi giây.
 */
export class TokenBucketLimiter {
  private readonly buckets = new Map<string, Bucket>()

  constructor(
    private readonly capacity: number,
    private readonly refillPerSec: number,
    private readonly nowFn: () => number = () => Date.now()
  ) {}

  consume(key: string): { allowed: boolean; remaining: number; retryAfterSec: number } {
    const now = this.nowFn()
    const bucket = this.buckets.get(key) ?? { tokens: this.capacity, lastRefillMs: now }

    const elapsedSec = Math.max(0, (now - bucket.lastRefillMs) / 1000)
    bucket.tokens = Math.min(this.capacity, bucket.tokens + elapsedSec * this.refillPerSec)
    bucket.lastRefillMs = now

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1
      this.buckets.set(key, bucket)
      return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfterSec: 0 }
    }

    this.buckets.set(key, bucket)
    const missing = 1 - bucket.tokens
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.ceil(missing / this.refillPerSec),
    }
  }
}

export function createTokenBucketApp(capacity = 3, refillPerSec = 1, nowFn?: () => number) {
  const app = express()
  const limiter = new TokenBucketLimiter(capacity, refillPerSec, nowFn)

  const rateLimitMiddleware: RequestHandler = (req, res, next) => {
    const clientKey = req.header('x-client-id') || req.ip || 'anonymous'
    const decision = limiter.consume(clientKey)
    res.setHeader('X-RateLimit-Remaining', String(decision.remaining))

    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSec))
      return res.status(429).json({
        error: 'Rate limit exceeded (Token Bucket)',
        retryAfterSec: decision.retryAfterSec,
      })
    }
    next()
  }

  app.get('/search', rateLimitMiddleware, (_req, res) => {
    res.json({ results: ['nodejs', 'postgresql', 'express'] })
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createTokenBucketApp(3, 0.5).listen(port, () => {
    console.log(`Token Bucket API running at http://localhost:${port}/search`)
  })
}
