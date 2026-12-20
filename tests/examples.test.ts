import { Writable } from 'node:stream'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { runEventLoopOrder } from '../examples/01-foundations/01-event-loop-order.js'
import { readFilesInParallel } from '../examples/01-foundations/02-non-blocking-fs.js'
import { compareBufferAndStream } from '../examples/01-foundations/03-stream-vs-buffer.js'
import { createRawHttpServer } from '../examples/01-foundations/04-raw-http-json-server.js'

import { createLayeredTasksApp } from '../examples/02-express-rest/01-layered-tasks-crud.js'
import {
  type AccessLogEntry,
  createTracingApp,
} from '../examples/02-express-rest/02-request-id-latency-middleware.js'
import { createValidatedOrdersApp } from '../examples/02-express-rest/03-zod-validation-middleware.js'
import { createGlobalErrorApp } from '../examples/02-express-rest/04-global-error-handler.js'

import {
  createPgPaginationApp,
  type QueryablePool,
} from '../examples/03-postgresql/01-pg-pool-pagination.js'
import {
  createPgTransferApp,
  type TxPool,
} from '../examples/03-postgresql/02-pg-atomic-transaction.js'
import { inspectTaskQueryPlan } from '../examples/03-postgresql/03-explain-analyze-query.js'
import {
  createPrismaTasksApp,
  type PrismaTaskRecord,
  type TaskPrismaDelegate,
} from '../examples/03-postgresql/04-prisma-relations-crud.js'

import { createJwtAuthApp } from '../examples/04-auth-security/01-scrypt-jwt-login.js'
import { createRefreshRotationApp } from '../examples/04-auth-security/02-refresh-token-rotation.js'
import { createRbacIdorApp } from '../examples/04-auth-security/03-rbac-idor-protection.js'
import { createSecuritySwaggerApp } from '../examples/04-auth-security/04-security-headers-swagger.js'

import { runOrdersIntegrationSuite } from '../examples/05-production/02-supertest-suite-demo.js'
import { createStructuredLoggingApp } from '../examples/05-production/03-pino-structured-logging.js'
import { createHealthShutdownApp } from '../examples/05-production/04-health-graceful-shutdown.js'

import {
  MemoryCacheStore,
  SafeCacheService,
} from '../examples/06-scaling/01-cache-aside-stampede.js'
import { InMemoryJobQueue } from '../examples/06-scaling/02-async-job-queue-worker.js'
import { createIdempotentPaymentsApp } from '../examples/06-scaling/03-idempotency-key-middleware.js'
import { createModularOrderFlow } from '../examples/06-scaling/04-modular-event-bus.js'
import { createTokenBucketApp } from '../examples/06-scaling/05-token-bucket-limiter.js'

describe('Chapter 1 — Node.js Runtime, Streams & node:http', () => {
  it('runs Event Loop phases in deterministic order', async () => {
    const trace = await runEventLoopOrder()
    expect(trace).toEqual([
      '1. sync: start',
      '2. sync: end',
      '3. nextTick: process.nextTick',
      '4. microtask: Promise.then',
      '5. timer: setTimeout(0)',
      '6. check: setImmediate inside timer',
    ])
  })

  it('reads files in parallel without blocking', async () => {
    const res = await readFilesInParallel(4)
    expect(res.filesRead).toBe(4)
    expect(res.totalBytes).toBeGreaterThan(0)
  })

  it('streams payload with exact byte parity vs buffer read', async () => {
    const res = await compareBufferAndStream(1)
    expect(res.streamedBytes).toBe(res.bufferedBytes)
    expect(res.chunksProcessed).toBeGreaterThan(1)
  })

  it('handles raw node:http routing, 400 invalid JSON and 413 payload limit', async () => {
    const server = createRawHttpServer()
    const health = await request(server).get('/health')
    expect(health.status).toBe(200)
    expect(health.body.status).toBe('ok')

    const created = await request(server).post('/users').send({ name: 'Linh' })
    expect(created.status).toBe(201)
    expect(created.body.name).toBe('Linh')

    const tooLarge = await request(server)
      .post('/users')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ name: 'a'.repeat(20_000) }))
    expect(tooLarge.status).toBe(413)
  })
})

describe('Chapter 2 — Express 5, Middleware, Zod & Global Error Handling', () => {
  it('supports CRUD lifecycle on layered tasks API', async () => {
    const app = createLayeredTasksApp()
    const created = await request(app).post('/tasks').send({ title: 'Build Astro site' })
    expect(created.status).toBe(201)

    const toggled = await request(app).patch(`/tasks/${created.body.id}/toggle`)
    expect(toggled.status).toBe(200)
    expect(toggled.body.done).toBe(true)

    const deleted = await request(app).delete(`/tasks/${created.body.id}`)
    expect(deleted.status).toBe(204)
  })

  it('attaches X-Request-Id, logs latency and protects internal metrics with API key', async () => {
    const logs: AccessLogEntry[] = []
    const app = createTracingApp(logs, 'secret-key')

    const ping = await request(app).get('/ping').set('X-Request-Id', 'trace-99')
    expect(ping.status).toBe(200)
    expect(ping.headers['x-request-id']).toBe('trace-99')
    expect(logs[0]?.requestId).toBe('trace-99')

    const denied = await request(app).get('/internal/metrics')
    expect(denied.status).toBe(401)

    const allowed = await request(app)
      .get('/internal/metrics')
      .set('X-Api-Key', 'secret-key')
    expect(allowed.status).toBe(200)
  })

  it('validates payloads via Zod middleware and masks 500 errors in production', async () => {
    const orderApp = createValidatedOrdersApp()
    const bad = await request(orderApp).post('/orders').send({ customerEmail: 'bad', items: [] })
    expect(bad.status).toBe(400)
    expect(bad.body.issues.length).toBeGreaterThan(0)

    const good = await request(orderApp)
      .post('/orders')
      .send({ customerEmail: 'be@example.com', items: [{ sku: 'CPU', quantity: 2, unitPrice: 100 }] })
    expect(good.status).toBe(201)
    expect(good.body.totalAmount).toBe(200)

    const errApp = createGlobalErrorApp(true)
    const notFound = await request(errApp).get('/users/0')
    expect(notFound.status).toBe(404)
    expect(notFound.body.error.code).toBe('USER_NOT_FOUND')

    const crash = await request(errApp).get('/users/crash')
    expect(crash.status).toBe(500)
    expect(crash.body.error.message).not.toContain('socket')
  })
})

describe('Chapter 3 — PostgreSQL (pg Pool, Transaction, EXPLAIN) & Prisma DI', () => {
  it('uses parameterized SQL and whitelist sorting for pagination', async () => {
    const captured: Array<{ text: string; values?: unknown[] }> = []
    const mockPool: QueryablePool = {
      async query(text, values) {
        captured.push({ text, values })
        if (text.includes('COUNT(*)')) return { rows: [{ total: 1 } as never] }
        return { rows: [{ id: 1, name: 'Laptop', category: 'tech', price: 1500 } as never] }
      },
    }

    const app = createPgPaginationApp(mockPool)
    const res = await request(app).get('/products?category=tech&minPrice=1000&sort=price_asc&page=1&limit=5')
    expect(res.status).toBe(200)
    expect(res.body.meta.total).toBe(1)
    expect(captured[0].text).toContain('ORDER BY price ASC')
    expect(captured[0].values).toEqual(['tech', 1000, 5, 0])
  })

  it('commits valid ACID transfer and rolls back on mid-flight failure', async () => {
    const balances = new Map<number, number>([
      [1, 1000],
      [2, 500],
    ])
    const makePool = (): TxPool => ({
      async connect() {
        const snapshot = new Map(balances)
        return {
          async query(text, values = []) {
            if (text === 'BEGIN' || text === 'COMMIT') return { rows: [] }
            if (text === 'ROLLBACK') {
              balances.clear()
              for (const [k, v] of snapshot) balances.set(k, v)
              return { rows: [] }
            }
            if (text.startsWith('SELECT id, balance')) {
              return {
                rows: [
                  { id: 1, balance: balances.get(1)! } as never,
                  { id: 2, balance: balances.get(2)! } as never,
                ],
              }
            }
            if (text.includes('balance - $1')) {
              balances.set(Number(values[1]), balances.get(Number(values[1]))! - Number(values[0]))
            }
            if (text.includes('balance + $1')) {
              balances.set(Number(values[1]), balances.get(Number(values[1]))! + Number(values[0]))
            }
            return { rows: [] }
          },
          release() {},
        }
      },
    })

    const app = createPgTransferApp(makePool())
    const ok = await request(app).post('/transfers').send({ fromId: 1, toId: 2, amount: 200 })
    expect(ok.status).toBe(201)
    expect(balances.get(1)).toBe(800)
    expect(balances.get(2)).toBe(700)

    const rolledBack = await request(app)
      .post('/transfers')
      .send({ fromId: 1, toId: 2, amount: 100, simulateFailure: true })
    expect(rolledBack.status).toBe(500)
    expect(balances.get(1)).toBe(800)
    expect(balances.get(2)).toBe(700)
  })

  it('parses EXPLAIN ANALYZE output and handles Prisma 1-N / N-N relations via DI', async () => {
    const plan = await inspectTaskQueryPlan(async () => ({
      rows: [
        { 'QUERY PLAN': 'Limit  (cost=0.15..12.40 rows=20 width=48) (actual time=0.04..0.09 rows=10 loops=1)' },
        { 'QUERY PLAN': '  ->  Index Scan using "Task_status_createdAt_idx" on "Task" (actual time=0.03..0.07 rows=10 loops=1)' },
        { 'QUERY PLAN': 'Execution Time: 0.142 ms' },
      ],
    }))
    expect(plan.usesIndex).toBe(true)
    expect(plan.scanType).toBe('Index Scan')
    expect(plan.executionTimeMs).toBe(0.142)

    const store: PrismaTaskRecord[] = []
    const delegate: TaskPrismaDelegate = {
      async findMany() {
        return store
      },
      async create(args) {
        const record: PrismaTaskRecord = {
          id: store.length + 1,
          title: args.data.title,
          status: args.data.status,
          category: args.data.category
            ? { id: 1, name: args.data.category.connectOrCreate.create.name }
            : null,
          tags: (args.data.tags?.connectOrCreate ?? []).map((t, idx) => ({
            id: idx + 1,
            name: t.create.name,
          })),
        }
        store.push(record)
        return record
      },
    }

    const prismaApp = createPrismaTasksApp(delegate)
    const created = await request(prismaApp)
      .post('/tasks')
      .send({ title: 'Optimize SQL', categoryName: 'DB', tagNames: ['pg', 'index'] })
    expect(created.status).toBe(201)
    expect(created.body.category.name).toBe('DB')
    expect(created.body.tags).toHaveLength(2)
  })
})

describe('Chapter 4 — Auth (scrypt + JWT, Refresh Rotation, RBAC/IDOR, Swagger)', () => {
  it('registers, logs in with scrypt + JWT and verifies Bearer token', async () => {
    const app = createJwtAuthApp('unit-secret')
    const reg = await request(app)
      .post('/auth/register')
      .send({ email: 'alice@example.com', password: 'Password123!' })
    expect(reg.status).toBe(201)

    const login = await request(app)
      .post('/auth/login')
      .send({ email: 'alice@example.com', password: 'Password123!' })
    expect(login.status).toBe(200)
    expect(login.body.accessToken).toBeTruthy()

    const me = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
    expect(me.status).toBe(200)
    expect(me.body.user.email).toBe('alice@example.com')
  })

  it('rotates refresh tokens and revokes session family on reuse', async () => {
    const app = createRefreshRotationApp('rot-secret')
    const login = await request(app).post('/auth/login').send({ userId: 'u-1' })
    const cookie1 = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0]

    const refresh1 = await request(app).post('/auth/refresh').set('Cookie', cookie1)
    expect(refresh1.status).toBe(200)
    const cookie2 = (refresh1.headers['set-cookie'] as unknown as string[])[0].split(';')[0]
    expect(cookie2).not.toBe(cookie1)

    // Reusing old cookie1 triggers reuse detection and revokes the entire family (including cookie2)
    const reuse = await request(app).post('/auth/refresh').set('Cookie', cookie1)
    expect(reuse.status).toBe(401)

    const afterRevoke = await request(app).post('/auth/refresh').set('Cookie', cookie2)
    expect(afterRevoke.status).toBe(401)
  })

  it('enforces RBAC, prevents IDOR, rate-limits and serves OpenAPI spec', async () => {
    const secret = 'rbac-test-secret'
    const app = createRbacIdorApp(secret)
    const aliceToken = jwt.sign({ id: 101, role: 'USER' }, secret)
    const adminToken = jwt.sign({ id: 1, role: 'ADMIN' }, secret)

    expect((await request(app).get('/admin/stats')).status).toBe(401)
    expect(
      (await request(app).get('/admin/stats').set('Authorization', `Bearer ${aliceToken}`)).status
    ).toBe(403)
    expect(
      (await request(app).get('/admin/stats').set('Authorization', `Bearer ${adminToken}`)).status
    ).toBe(200)

    // IDOR: Alice (101) cannot edit Bob's note (id=2, ownerId=202)
    const idorAttempt = await request(app)
      .patch('/notes/2')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ content: 'hacked' })
    expect(idorAttempt.status).toBe(403)

    const secApp = createSecuritySwaggerApp(2)
    const spec = await request(secApp).get('/openapi.json')
    expect(spec.status).toBe(200)
    expect(spec.body.openapi).toBe('3.0.3')

    expect((await request(secApp).get('/public/status')).status).toBe(200)
    expect((await request(secApp).get('/public/status')).status).toBe(200)
    expect((await request(secApp).get('/public/status')).status).toBe(429)
  })
})

describe('Chapter 5 — Testing, Pino Structured Logging & Health Probes', () => {
  it('passes Supertest integration suite', async () => {
    const res = await runOrdersIntegrationSuite()
    expect(res.passedChecks).toBe(5)
  })

  it('redacts authorization & password fields in Pino JSON logs and toggles readiness on shutdown', async () => {
    const lines: string[] = []
    const sink = new Writable({
      write(chunk, _enc, cb) {
        lines.push(chunk.toString())
        cb()
      },
    })

    const logApp = createStructuredLoggingApp(sink)
    const res = await request(logApp).get('/payments').set('Authorization', 'Bearer top-secret')
    expect(res.status).toBe(200)
    const joined = lines.join('\n')
    expect(joined).toContain('[REDACTED]')
    expect(joined).not.toContain('top-secret')
    expect(joined).not.toContain('super-secret-password')

    const { app: healthApp, markShuttingDown } = createHealthShutdownApp()
    expect((await request(healthApp).get('/health/ready')).status).toBe(200)
    markShuttingDown()
    expect((await request(healthApp).get('/health/ready')).status).toBe(503)
    expect((await request(healthApp).get('/health/live')).status).toBe(200)
  })
})

describe('Chapter 6 — Caching Stampede, Job Queue, Idempotency, Event Bus & Token Bucket', () => {
  it('deduplicates concurrent cache misses to a single DB load (anti-stampede)', async () => {
    const svc = new SafeCacheService(new MemoryCacheStore())
    let loads = 0
    const loader = async () => {
      loads += 1
      await new Promise((r) => setTimeout(r, 25))
      return { sku: 'A1' }
    }

    const all = await Promise.all(
      Array.from({ length: 15 }, () => svc.getOrLoad('sku:A1', 5000, loader))
    )
    expect(loads).toBe(1)
    expect(all[0]).toEqual({ sku: 'A1' })
  })

  it('processes async queue with retries and routes exhausted jobs to DLQ', async () => {
    const tries = new Map<string, number>()
    const queue = new InMemoryJobQueue<{ n: number }>(
      async (job) => {
        const count = (tries.get(job.id) ?? 0) + 1
        tries.set(job.id, count)
        if (job.id === 'flaky' && count < 2) throw new Error('temp error')
        if (job.id === 'broken') throw new Error('permanent error')
      },
      { concurrency: 2, baseDelayMs: 5 }
    )

    queue.enqueue('ok', { n: 1 })
    queue.enqueue('flaky', { n: 2 }, 3)
    queue.enqueue('broken', { n: 3 }, 2)
    await queue.waitUntilIdle()

    expect(queue.completed).toContain('ok')
    expect(queue.completed).toContain('flaky')
    expect(queue.deadLetters.map((d) => d.job.id)).toEqual(['broken'])
  })

  it('replays response on duplicate Idempotency-Key without double-charging', async () => {
    const app = createIdempotentPaymentsApp()
    const first = await request(app)
      .post('/payments')
      .set('Idempotency-Key', 'idem-123')
      .send({ orderId: 'ORD-1', amount: 500 })
    expect(first.status).toBe(201)

    const second = await request(app)
      .post('/payments')
      .set('Idempotency-Key', 'idem-123')
      .send({ orderId: 'ORD-1', amount: 500 })
    expect(second.status).toBe(201)
    expect(second.headers['x-idempotent-replayed']).toBe('true')
    expect(second.body.paymentId).toBe(first.body.paymentId)

    const count = await request(app).get('/payments/count')
    expect(count.body.totalCharged).toBe(1)
  })

  it('decouples modules via typed Event Bus and enforces Token Bucket burst + refill', async () => {
    const flow = createModularOrderFlow()
    flow.placeOrder('user-1', 120_000)
    expect(flow.sentEmails).toHaveLength(1)
    expect(flow.analyticsEvents).toEqual(['revenue:120000'])

    let fakeNow = 100_000
    const app = createTokenBucketApp(2, 1, () => fakeNow)

    expect((await request(app).get('/search').set('X-Client-Id', 'c1')).status).toBe(200)
    expect((await request(app).get('/search').set('X-Client-Id', 'c1')).status).toBe(200)
    expect((await request(app).get('/search').set('X-Client-Id', 'c1')).status).toBe(429)

    // Sau 1 giây nạp lại 1 token -> được phép gọi tiếp
    fakeNow += 1_000
    expect((await request(app).get('/search').set('X-Client-Id', 'c1')).status).toBe(200)
  })
})
