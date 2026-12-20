import pg from 'pg'
import { isMain } from '../_shared/is-main.js'

export interface ExplainSummary {
  usesIndex: boolean
  scanType: string
  executionTimeMs: number | null
  planLines: string[]
}

/**
 * Phân tích đầu ra của EXPLAIN (ANALYZE, BUFFERS) trên PostgreSQL
 * để phát hiện truy vấn bị Seq Scan trên bảng lớn cần tạo Composite Index.
 */
export function parseExplainPlan(planLines: string[]): ExplainSummary {
  const joined = planLines.join('\n')
  const usesIndex = /Index(?: Only)? Scan|Bitmap Index Scan/i.test(joined)
  const scanMatch = joined.match(/(Index Only Scan|Index Scan|Bitmap Heap Scan|Seq Scan)/i)
  const timeMatch = joined.match(/Execution Time:\s+([\d.]+)\s+ms/i)

  return {
    usesIndex,
    scanType: scanMatch ? scanMatch[1] : 'Unknown',
    executionTimeMs: timeMatch ? Number(timeMatch[1]) : null,
    planLines,
  }
}

export async function inspectTaskQueryPlan(
  queryFn: (sql: string, params: unknown[]) => Promise<{ rows: Array<{ 'QUERY PLAN': string }> }>,
  status: 'TODO' | 'DOING' | 'DONE' = 'TODO'
): Promise<ExplainSummary> {
  const sql = `
    EXPLAIN (ANALYZE, BUFFERS)
    SELECT id, title, status, "createdAt"
    FROM "Task"
    WHERE status = $1
    ORDER BY "createdAt" DESC
    LIMIT 20
  `
  const result = await queryFn(sql, [status])
  return parseExplainPlan(result.rows.map((r) => r['QUERY PLAN']))
}

if (isMain(import.meta.url)) {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/nodejs_learn',
  })
  try {
    const summary = await inspectTaskQueryPlan((sql, params) => pool.query(sql, params), 'TODO')
    console.log('Kết quả EXPLAIN ANALYZE:', summary)
  } finally {
    await pool.end()
  }
}
