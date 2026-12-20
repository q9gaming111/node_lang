import { isMain } from '../_shared/is-main.js'

export interface Job<T> {
  id: string
  payload: T
  attempts: number
  maxAttempts: number
}

/**
 * Hàng đợi bất đồng bộ (Producer / Worker) hỗ trợ giới hạn concurrency,
 * retry với exponential backoff và ghi nhận Dead-Letter Queue (DLQ) khi quá số lần thử.
 * Giúp nắm trọn bản chất bên dưới BullMQ / RabbitMQ mà không cần bật Redis.
 */
export class InMemoryJobQueue<T> {
  private readonly pending: Job<T>[] = []
  public readonly completed: string[] = []
  public readonly deadLetters: Array<{ job: Job<T>; error: string }> = []
  private activeCount = 0

  constructor(
    private readonly worker: (job: Job<T>) => Promise<void>,
    private readonly options: { concurrency: number; baseDelayMs: number }
  ) {}

  enqueue(id: string, payload: T, maxAttempts = 3): void {
    this.pending.push({ id, payload, attempts: 0, maxAttempts })
    this.pump()
  }

  private pump(): void {
    while (this.activeCount < this.options.concurrency && this.pending.length > 0) {
      const job = this.pending.shift()!
      this.activeCount += 1
      void this.runJob(job)
    }
  }

  private async runJob(job: Job<T>): Promise<void> {
    job.attempts += 1
    try {
      await this.worker(job)
      this.completed.push(job.id)
    } catch (err) {
      if (job.attempts < job.maxAttempts) {
        const delay = this.options.baseDelayMs * 2 ** (job.attempts - 1)
        await new Promise((r) => setTimeout(r, delay))
        this.pending.push(job)
      } else {
        this.deadLetters.push({ job, error: (err as Error).message })
      }
    } finally {
      this.activeCount -= 1
      this.pump()
    }
  }

  async waitUntilIdle(): Promise<void> {
    while (this.activeCount > 0 || this.pending.length > 0) {
      await new Promise((r) => setTimeout(r, 10))
    }
  }
}

if (isMain(import.meta.url)) {
  const attemptsMap = new Map<string, number>()
  const queue = new InMemoryJobQueue<{ email: string }>(
    async (job) => {
      const n = (attemptsMap.get(job.id) ?? 0) + 1
      attemptsMap.set(job.id, n)
      if (job.id === 'job-flaky' && n < 2) throw new Error('SMTP temporary timeout')
      if (job.id === 'job-poison') throw new Error('Invalid recipient address')
    },
    { concurrency: 2, baseDelayMs: 20 }
  )

  queue.enqueue('job-ok', { email: 'a@example.com' })
  queue.enqueue('job-flaky', { email: 'b@example.com' }, 3)
  queue.enqueue('job-poison', { email: 'bad@example.com' }, 2)
  await queue.waitUntilIdle()

  console.log('Completed:', queue.completed)
  console.log('Dead-Letter Queue:', queue.deadLetters.map((d) => `${d.job.id}: ${d.error}`))
}
