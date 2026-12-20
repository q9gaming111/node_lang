import express from 'express'
import pg from 'pg'
import { z } from 'zod'
import { AppError, handleError, jsonBody, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

export interface TxClient {
  query: <T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    values?: unknown[]
  ) => Promise<{ rows: T[] }>
  release: () => void
}

export interface TxPool {
  connect: () => Promise<TxClient>
}

const transferSchema = z
  .object({
    fromId: z.number().int().positive(),
    toId: z.number().int().positive(),
    amount: z.number().positive(),
    simulateFailure: z.boolean().default(false),
  })
  .refine((v) => v.fromId !== v.toId, { message: 'Cannot transfer to the same account' })

/**
 * Giao dịch chuyển tiền nguyên tử (ACID):
 * Dùng BEGIN + SELECT ... FOR UPDATE (khoá dòng theo thứ tự id để tránh deadlock) + COMMIT/ROLLBACK.
 */
export function createPgTransferApp(pool: TxPool) {
  const app = express()
  app.use(jsonBody())

  app.post('/transfers', async (req, res) => {
    const input = transferSchema.parse(req.body)
    const client = await pool.connect()

    try {
      await client.query('BEGIN')

      // Khóa dòng theo thứ tự ID tăng dần giúp tránh Deadlock khi 2 request chuyển ngược chiều
      const [firstId, secondId] = [input.fromId, input.toId].sort((a, b) => a - b)
      const locked = await client.query<{ id: number; balance: number }>(
        'SELECT id, balance FROM accounts WHERE id IN ($1, $2) ORDER BY id FOR UPDATE',
        [firstId, secondId]
      )

      const sender = locked.rows.find((row) => row.id === input.fromId)
      const receiver = locked.rows.find((row) => row.id === input.toId)
      if (!sender || !receiver) throw new AppError(404, 'Account not found')
      if (Number(sender.balance) < input.amount) {
        throw new AppError(409, 'Insufficient funds')
      }

      await client.query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [
        input.amount,
        input.fromId,
      ])

      if (input.simulateFailure) {
        throw new AppError(500, 'Simulated mid-transaction crash')
      }

      await client.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [
        input.amount,
        input.toId,
      ])

      await client.query('COMMIT')
      res.status(201).json({ status: 'committed', amount: input.amount })
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/nodejs_learn',
  })
  const port = Number(process.env.PORT ?? 3000)
  createPgTransferApp(pool).listen(port, () => {
    console.log(`PostgreSQL ACID Transfer API running at http://localhost:${port}/transfers`)
  })
}
