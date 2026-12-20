import express, { type ErrorRequestHandler } from 'express'
import { isMain } from '../_shared/is-main.js'

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message)
  }
}

// Express 5 tự động forward Promise rejection tới error middleware tập trung
export function createGlobalErrorApp(isProd = process.env.NODE_ENV === 'production') {
  const app = express()

  app.get('/users/:id', async (req, res) => {
    if (req.params.id === '0') {
      throw new HttpError(404, 'USER_NOT_FOUND', 'Không tìm thấy người dùng')
    }
    if (req.params.id === 'conflict') {
      throw new HttpError(409, 'EMAIL_EXISTS', 'Email đã được đăng ký')
    }
    if (req.params.id === 'crash') {
      throw new Error('Unexpected database socket failure')
    }
    res.json({ id: req.params.id, active: true })
  })

  const globalErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({
        error: { code: err.code, message: err.message },
      })
    }

    // Không bao giờ rò rỉ chi tiết lỗi hệ thống / stack trace ở production
    return res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: isProd ? 'Đã xảy ra lỗi hệ thống' : (err as Error).message,
      },
    })
  }

  app.use(globalErrorHandler)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createGlobalErrorApp(true).listen(port, () => {
    console.log(`Global Error API listening on http://localhost:${port}/users/0`)
  })
}
