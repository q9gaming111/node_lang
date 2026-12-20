import crypto from 'node:crypto'
import express from 'express'
import jwt from 'jsonwebtoken'
import { AppError, handleError, jsonBody, missingRoute } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

interface RefreshRecord {
  userId: string
  familyId: string
  revoked: boolean
}

function parseCookie(header: string | undefined, name: string): string | null {
  if (!header) return null
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
  return null
}

/**
 * Luồng Access Token ngắn hạn + Refresh Token Rotation lưu trong HttpOnly Cookie.
 * Nếu phát hiện Refresh Token cũ đã bị thu hồi được gửi lại (Reuse Detection) -> thu hồi cả family.
 */
export function createRefreshRotationApp(secret = 'dev-access-secret') {
  const app = express()
  const refreshStore = new Map<string, RefreshRecord>()

  function issuePair(userId: string, familyId: string = crypto.randomUUID()) {
    const accessToken = jwt.sign({ type: 'access' }, secret, {
      subject: userId,
      expiresIn: '15m',
    })
    const refreshToken = crypto.randomBytes(32).toString('base64url')
    refreshStore.set(refreshToken, { userId, familyId, revoked: false })
    return { accessToken, refreshToken }
  }

  function revokeFamily(familyId: string) {
    for (const record of refreshStore.values()) {
      if (record.familyId === familyId) record.revoked = true
    }
  }

  app.use(jsonBody())

  app.post('/auth/login', (req, res) => {
    const userId = typeof req.body?.userId === 'string' ? req.body.userId : 'user-1'
    const { accessToken, refreshToken } = issuePair(userId)
    res.setHeader(
      'Set-Cookie',
      `refresh_token=${refreshToken}; HttpOnly; SameSite=Lax; Path=/auth; Max-Age=604800`
    )
    res.json({ accessToken })
  })

  app.post('/auth/refresh', (req, res) => {
    const token = parseCookie(req.header('cookie'), 'refresh_token')
    if (!token) throw new AppError(401, 'Missing refresh_token cookie')

    const record = refreshStore.get(token)
    if (!record) throw new AppError(401, 'Unknown refresh token')

    if (record.revoked) {
      // Phát hiện tái sử dụng token cũ -> dấu hiệu token bị đánh cắp, thu hồi toàn bộ chuỗi phiên!
      revokeFamily(record.familyId)
      throw new AppError(401, 'Refresh token reuse detected — session family revoked')
    }

    record.revoked = true
    const nextPair = issuePair(record.userId, record.familyId)
    res.setHeader(
      'Set-Cookie',
      `refresh_token=${nextPair.refreshToken}; HttpOnly; SameSite=Lax; Path=/auth; Max-Age=604800`
    )
    res.json({ accessToken: nextPair.accessToken })
  })

  app.post('/auth/logout', (req, res) => {
    const token = parseCookie(req.header('cookie'), 'refresh_token')
    if (token) {
      const record = refreshStore.get(token)
      if (record) revokeFamily(record.familyId)
    }
    res.setHeader('Set-Cookie', 'refresh_token=; HttpOnly; SameSite=Lax; Path=/auth; Max-Age=0')
    res.status(204).end()
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createRefreshRotationApp().listen(port, () => {
    console.log(`Refresh Rotation API running at http://localhost:${port}/auth/login`)
  })
}
