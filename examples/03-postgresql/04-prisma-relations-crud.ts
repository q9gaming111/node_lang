import { PrismaClient } from '@prisma/client'
import express from 'express'
import { z } from 'zod'
import { handleError, jsonBody, missingRoute, pageQuery, taskStatus } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

export interface PrismaTaskRecord {
  id: number
  title: string
  status: 'TODO' | 'DOING' | 'DONE'
  category: { id: number; name: string } | null
  tags: Array<{ id: number; name: string }>
}

export interface TaskPrismaDelegate {
  findMany: (args: {
    where?: { status?: 'TODO' | 'DOING' | 'DONE'; category?: { name: string }; tags?: { some: { name: string } } }
    include: { category: true; tags: true }
    orderBy: { createdAt: 'desc' }
    skip: number
    take: number
  }) => Promise<PrismaTaskRecord[]>
  create: (args: {
    data: {
      title: string
      status: 'TODO' | 'DOING' | 'DONE'
      category?: { connectOrCreate: { where: { name: string }; create: { name: string } } }
      tags?: { connectOrCreate: Array<{ where: { name: string }; create: { name: string } }> }
    }
    include: { category: true; tags: true }
  }) => Promise<PrismaTaskRecord>
}

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(120),
  status: taskStatus.default('TODO'),
  categoryName: z.string().trim().min(2).optional(),
  tagNames: z.array(z.string().trim().min(1)).max(5).default([]),
})

const listQuerySchema = pageQuery.extend({
  category: z.string().trim().min(1).optional(),
  tag: z.string().trim().min(1).optional(),
})

/**
 * Express API dùng Prisma Client thao tác quan hệ 1-N (Category -> Task) & N-N (Task <-> Tag).
 * Nhận taskDelegate qua Dependency Injection để dễ unit/integration test không cần DB sống.
 */
export function createPrismaTasksApp(taskDelegate: TaskPrismaDelegate) {
  const app = express()
  app.use(jsonBody())

  app.get('/tasks', async (req, res) => {
    const q = listQuerySchema.parse(req.query)
    const items = await taskDelegate.findMany({
      where: {
        ...(q.status ? { status: q.status } : {}),
        ...(q.category ? { category: { name: q.category } } : {}),
        ...(q.tag ? { tags: { some: { name: q.tag } } } : {}),
      },
      include: { category: true, tags: true },
      orderBy: { createdAt: 'desc' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    })
    res.json({ items, page: q.page, limit: q.limit })
  })

  app.post('/tasks', async (req, res) => {
    const input = createTaskSchema.parse(req.body)
    const created = await taskDelegate.create({
      data: {
        title: input.title,
        status: input.status,
        ...(input.categoryName
          ? {
              category: {
                connectOrCreate: {
                  where: { name: input.categoryName },
                  create: { name: input.categoryName },
                },
              },
            }
          : {}),
        ...(input.tagNames.length
          ? {
              tags: {
                connectOrCreate: input.tagNames.map((name) => ({
                  where: { name },
                  create: { name },
                })),
              },
            }
          : {}),
      },
      include: { category: true, tags: true },
    })
    res.status(201).json(created)
  })

  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const prisma = new PrismaClient()
  const port = Number(process.env.PORT ?? 3000)
  createPrismaTasksApp(prisma.task as unknown as TaskPrismaDelegate).listen(port, () => {
    console.log(`Prisma 1-N & N-N API listening on http://localhost:${port}/tasks`)
  })
}
