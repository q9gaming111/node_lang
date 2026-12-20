import express, { Router, type Request, type Response } from 'express'
import { AppError, handleError, jsonBody, missingRoute, numericId } from '../_shared/http.js'
import { isMain } from '../_shared/is-main.js'

export interface Task {
  id: number
  title: string
  done: boolean
}

// 1. Service layer: chứa toàn bộ nghiệp vụ, không phụ thuộc req/res của Express
class TaskService {
  private nextId = 2
  private items: Task[] = [{ id: 1, title: 'Thiết kế REST API phân lớp', done: false }]

  list(): Task[] {
    return this.items
  }

  create(title: string): Task {
    const clean = title.trim()
    if (clean.length < 2) throw new AppError(400, 'Title must be at least 2 characters')
    const task: Task = { id: this.nextId++, title: clean, done: false }
    this.items.push(task)
    return task
  }

  toggle(id: number): Task {
    const found = this.items.find((t) => t.id === id)
    if (!found) throw new AppError(404, 'Task not found')
    found.done = !found.done
    return found
  }

  remove(id: number): void {
    const index = this.items.findIndex((t) => t.id === id)
    if (index === -1) throw new AppError(404, 'Task not found')
    this.items.splice(index, 1)
  }
}

// 2. Controller + Router layer: nhận HTTP input, gọi Service, trả HTTP status chuẩn
export function createLayeredTasksApp() {
  const app = express()
  const service = new TaskService()
  const router = Router()

  router.get('/', (_req: Request, res: Response) => {
    res.json({ items: service.list() })
  })

  router.post('/', (req: Request, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title : ''
    res.status(201).json(service.create(title))
  })

  router.patch('/:id/toggle', (req: Request, res: Response) => {
    const id = numericId.parse(req.params.id)
    res.json(service.toggle(id))
  })

  router.delete('/:id', (req: Request, res: Response) => {
    const id = numericId.parse(req.params.id)
    service.remove(id)
    res.status(204).end()
  })

  app.use(jsonBody())
  app.use('/tasks', router)
  app.use(missingRoute)
  app.use(handleError)
  return app
}

if (isMain(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createLayeredTasksApp().listen(port, () => {
    console.log(`Layered Tasks API listening on http://localhost:${port}/tasks`)
  })
}
