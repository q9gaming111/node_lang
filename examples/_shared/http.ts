import express, { type ErrorRequestHandler, type RequestHandler } from 'express'
import { z } from 'zod'

export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export const missingRoute: RequestHandler = (_req, _res, next) =>
  next(new AppError(404, 'Route not found'))

export const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error)
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: 'Invalid input', issues: error.issues })
  } else if (error instanceof AppError) {
    res.status(error.status).json({ error: error.message })
  } else if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
    const tooLarge = error.type === 'entity.too.large'
    res.status(tooLarge ? 413 : 400).json({ error: tooLarge ? 'Body too large' : 'Invalid JSON' })
  } else {
    res.status(500).json({ error: 'Internal server error' })
  }
}

export const jsonBody = () => express.json({ limit: '16kb' })
export const numericId = z.coerce.number().int().min(1).max(2147483647)
export const taskStatus = z.enum(['TODO', 'DOING', 'DONE'])
export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: taskStatus.optional(),
})
