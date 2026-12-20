import crypto from 'node:crypto'
import { promisify } from 'node:util'
import express, { type RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { AppError, handleError, jsonBody, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

const scryptAsync = promisify(crypto.scrypt)

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = (await scryptAsync(password, salt, 64)) as Buffer
  return `${salt}:${derived.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, keyHex] = stored.split(':')
  if (!salt || !keyHex) return false
  const derived = (await scryptAsync(password, salt, 64)) as Buffer
  const expected = Buffer.from(keyHex, 'hex')
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected)
}

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(72),
})

export function createJwtAuthApp(secret = process.env.JWT_SECRET ?? 'dev-jwt-secret-change-me') {
  const app = express()
  const users = new Map<string, { id: number; email: string; passwordHash: string }>()
  let nextId = 1

  const requireAuth: RequestHandler = (req, res, next) => {
    const auth = req.header('authorization') ?? ''
    if (!auth.startsWith('Bearer ')) return next(new AppError(401, 'Missing Bearer token'))
    try {
      const payload = jwt.verify(auth.slice(7), secret, { algorithms: ['HS256'] }) as {
        sub: string
        email: string
      }
      res.locals.user = { id: Number(payload.sub), email: payload.email }
      next()
    } catch {
      next(new AppError(401, 'Invalid or expired access token'))
    }
  }

  app.use(jsonBody())

  app.post('/auth/register', async (req, res) => {
    const { email, password } = credentialsSchema.parse(req.body)
    if (users.has(email)) throw new AppError(409, 'Email already registered')
    const user = { id: nextId++, email, passwordHash: await hashPassword(password) }
    users.set(email, user)
    res.status(201).json({ id: user.id, email: user.email })
  })

  app.post('/auth/login', async (req, res) => {
    const { email, password } = credentialsSchema.parse(req.body)
    const user = users.get(email)
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new AppError(401, 'Invalid email or password')
    }
    const accessToken = jwt.sign({ email: user.email }, secret, {
      subject: String(user.id),
      expiresIn: '15m',
      algorithm: 'HS256',
    })
    res.json({ accessToken })
  })

  app.get('/auth/me', requireAuth, (_req, res) => {
    res.json({ user: res.locals.user })
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createJwtAuthApp().listen(port, () => {
    console.log(`scrypt + JWT Auth API running at http://localhost:${port}/auth/register`)
  })
}
