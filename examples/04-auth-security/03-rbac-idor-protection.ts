import express, { type RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { AppError, handleError, jsonBody, missingRoute, numericId } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

export interface AuthUser {
  id: number
  role: 'USER' | 'ADMIN'
}

interface Note {
  id: number
  ownerId: number
  content: string
}

/**
 * Phân biệt rõ 401 Unauthorized (chưa xác thực) và 403 Forbidden (không đủ quyền / không phải chủ sở hữu).
 */
export function createRbacIdorApp(secret = 'dev-rbac-secret') {
  const app = express()
  const notes: Note[] = [
    { id: 1, ownerId: 101, content: 'Ghi chú riêng tư của Alice' },
    { id: 2, ownerId: 202, content: 'Ghi chú riêng tư của Bob' },
  ]

  const requireAuth: RequestHandler = (req, res, next) => {
    const header = req.header('authorization') ?? ''
    if (!header.startsWith('Bearer ')) return next(new AppError(401, 'Unauthorized'))
    try {
      res.locals.user = jwt.verify(header.slice(7), secret) as AuthUser
      next()
    } catch {
      next(new AppError(401, 'Invalid token'))
    }
  }

  const requireRole = (role: AuthUser['role']): RequestHandler => (_req, res, next) => {
    const user = res.locals.user as AuthUser
    if (user.role !== role) return next(new AppError(403, `Requires role ${role}`))
    next()
  }

  app.use(jsonBody())

  // Chỉ ADMIN mới xem được thống kê toàn hệ thống
  app.get('/admin/stats', requireAuth, requireRole('ADMIN'), (_req, res) => {
    res.json({ totalNotes: notes.length })
  })

  // Chống IDOR: chỉ chủ sở hữu (ownerId === user.id) hoặc ADMIN mới được sửa ghi chú
  app.patch('/notes/:id', requireAuth, (req, res) => {
    const id = numericId.parse(req.params.id)
    const note = notes.find((n) => n.id === id)
    if (!note) throw new AppError(404, 'Note not found')

    const user = res.locals.user as AuthUser
    if (note.ownerId !== user.id && user.role !== 'ADMIN') {
      throw new AppError(403, 'Forbidden: you do not own this note')
    }

    note.content = typeof req.body?.content === 'string' ? req.body.content : note.content
    res.json(note)
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const secret = 'dev-rbac-secret'
  const aliceToken = jwt.sign({ id: 101, role: 'USER' }, secret)
  const adminToken = jwt.sign({ id: 1, role: 'ADMIN' }, secret)
  const port = Number(process.env.PORT ?? 3000)
  createRbacIdorApp(secret).listen(port, () => {
    console.log(`RBAC + IDOR API running at http://localhost:${port}`)
    console.log('Alice JWT (USER id=101):', aliceToken)
    console.log('Admin JWT (ADMIN id=1):', adminToken)
  })
}
