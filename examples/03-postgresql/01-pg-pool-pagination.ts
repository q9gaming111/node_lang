import express from 'express'
import pg from 'pg'
import { z } from 'zod'
import { handleError, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

export interface QueryablePool {
  query: <T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    values?: unknown[]
  ) => Promise<{ rows: T[] }>
}

const SORT_WHITELIST: Record<string, string> = {
  price_asc: 'price ASC',
  price_desc: 'price DESC',
  newest: 'created_at DESC',
}

const filterQuerySchema = z.object({
  category: z.string().trim().min(1).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'newest']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

/**
 * Dùng Parameterized Query ($1, $2...) chống SQL Injection và whitelist cột ORDER BY.
 */
export function createPgPaginationApp(pool: QueryablePool) {
  const app = express()

  app.get('/products', async (req, res) => {
    const q = filterQuerySchema.parse(req.query)
    const where: string[] = []
    const params: unknown[] = []

    if (q.category) {
      params.push(q.category)
      where.push(`category = $${params.length}`)
    }
    if (q.minPrice !== undefined) {
      params.push(q.minPrice)
      where.push(`price >= $${params.length}`)
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const offset = (q.page - 1) * q.limit
    const listParams = [...params, q.limit, offset]

    const sql = `
      SELECT id, name, category, price
      FROM products
      ${whereSql}
      ORDER BY ${SORT_WHITELIST[q.sort]}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `
    const countSql = `SELECT COUNT(*)::int AS total FROM products ${whereSql}`

    const [itemsResult, countResult] = await Promise.all([
      pool.query(sql, listParams),
      pool.query<{ total: number }>(countSql, params),
    ])

    const total = countResult.rows[0]?.total ?? 0
    res.json({
      items: itemsResult.rows,
      meta: {
        page: q.page,
        limit: q.limit,
        total,
        totalPages: Math.ceil(total / q.limit),
      },
    })
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/nodejs_learn',
    max: 10,
  })
  const port = Number(process.env.PORT ?? 3000)
  createPgPaginationApp(pool).listen(port, () => {
    console.log(`PostgreSQL Pagination API listening on http://localhost:${port}/products`)
  })
}
