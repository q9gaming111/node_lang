import { isMain } from '../_shared/is-main.js'

/**
 * Interface chuẩn để dễ dàng thay MemoryCacheStore bằng RedisClient (ioredis / node-redis)
 * ở môi trường production mà không cần sửa business logic.
 */
export interface CacheAdapter {
  get<T>(key: string): Promise<T | undefined>
  set<T>(key: string, value: T, ttlMs: number): Promise<void>
  del(key: string): Promise<void>
}

export class MemoryCacheStore implements CacheAdapter {
  private readonly store = new Map<string, { value: unknown; expiresAt: number }>()

  constructor(private readonly maxEntries = 500) {}

  async get<T>(key: string): Promise<T | undefined> {
    const entry = this.store.get(key)
    if (!entry) return undefined
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return undefined
    }
    // Di chuyển lên cuối Map để giữ hành vi LRU
    this.store.delete(key)
    this.store.set(key, entry)
    return entry.value as T
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value
      if (oldestKey !== undefined) this.store.delete(oldestKey)
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs })
  }

  async del(key: string): Promise<void> {
    this.store.delete(key)
  }
}

/**
 * Cache-Aside + Singleflight (chống Cache Stampede / Thundering Herd):
 * Nếu 100 request cùng miss cache một key tại cùng thời điểm, chỉ gọi DB đúng 1 lần duy nhất.
 */
export class SafeCacheService {
  private readonly inflight = new Map<string, Promise<unknown>>()

  constructor(private readonly cache: CacheAdapter) {}

  async getOrLoad<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
    const cached = await this.cache.get<T>(key)
    if (cached !== undefined) return cached

    const pending = this.inflight.get(key) as Promise<T> | undefined
    if (pending) return pending

    const work = loader()
      .then(async (value) => {
        await this.cache.set(key, value, ttlMs)
        return value
      })
      .finally(() => {
        this.inflight.delete(key)
      })

    this.inflight.set(key, work)
    return work
  }
}

if (isMain(import.meta.url)) {
  const service = new SafeCacheService(new MemoryCacheStore())
  let dbCalls = 0
  const loadProduct = async () => {
    dbCalls += 1
    await new Promise((r) => setTimeout(r, 40))
    return { id: 'p-1', name: 'Mechanical Keyboard', price: 1_900_000 }
  }

  const results = await Promise.all(
    Array.from({ length: 20 }, () => service.getOrLoad('product:p-1', 5_000, loadProduct))
  )
  console.log(`20 request đồng thời -> chỉ gọi DB ${dbCalls} lần!`, results[0])
}
