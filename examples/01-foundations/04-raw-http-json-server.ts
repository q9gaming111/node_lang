import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import { isMain } from '../_shared/is-main.js'

const MAX_BODY_BYTES = 16 * 1024 // 16KB

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let total = 0

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buf.byteLength
    if (total > MAX_BODY_BYTES) {
      throw Object.assign(new Error('Body too large'), { status: 413 })
    }
    chunks.push(buf)
  }

  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw.trim()) return {}

  try {
    return JSON.parse(raw)
  } catch {
    throw Object.assign(new Error('Invalid JSON payload'), { status: 400 })
  }
}

export function createRawHttpServer() {
  const users: Array<{ id: number; name: string }> = [{ id: 1, name: 'An Nguyen' }]

  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')

    try {
      if (req.method === 'GET' && url.pathname === '/health') {
        return sendJson(res, 200, { status: 'ok', runtime: process.version })
      }

      if (req.method === 'GET' && url.pathname === '/users') {
        return sendJson(res, 200, { items: users })
      }

      if (req.method === 'POST' && url.pathname === '/users') {
        const body = (await readJsonBody(req)) as { name?: unknown }
        if (typeof body.name !== 'string' || body.name.trim().length < 2) {
          return sendJson(res, 400, { error: 'Field "name" must be at least 2 characters' })
        }
        const created = { id: users.length + 1, name: body.name.trim() }
        users.push(created)
        return sendJson(res, 201, created)
      }

      return sendJson(res, 404, { error: 'Route not found' })
    } catch (err) {
      const status = (err as { status?: number }).status ?? 500
      const message = status < 500 ? (err as Error).message : 'Internal server error'
      return sendJson(res, status, { error: message })
    }
  })
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createRawHttpServer().listen(port, () => {
    console.log(`Raw node:http server running at http://localhost:${port}`)
  })
}
