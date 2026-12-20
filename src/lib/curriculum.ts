import type { CollectionEntry } from 'astro:content'

export type LevelId = 'basic' | 'intermediate' | 'advanced'
export type ChapterId =
  | '01-foundations'
  | '02-express-rest'
  | '03-postgresql'
  | '04-auth-security'
  | '05-production'
  | '06-scaling'

export interface LevelMeta {
  id: LevelId
  label: string
  subtitle: string
  badgeClass: string
}

export interface ChapterMeta {
  id: ChapterId
  order: number
  level: LevelId
  title: string
  shortTitle: string
  summary: string
  stackTags: string[]
}

export const LEVELS: Record<LevelId, LevelMeta> = {
  basic: {
    id: 'basic',
    label: 'Cơ bản',
    subtitle: 'Nền tảng Node.js Runtime, Streams, HTTP thuần & Express 5 REST API',
    badgeClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Trung cấp · Job-Ready',
    subtitle: 'PostgreSQL thực chiến (pg + Prisma), JWT Refresh Rotation, RBAC & Bảo mật API',
    badgeClass:
      'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  advanced: {
    id: 'advanced',
    label: 'Nâng cao',
    subtitle: 'Testing, Pino Logging, Docker Multi-stage, Caching Stampede, Queue & Modular Monolith',
    badgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
}

export const LEVEL_ORDER: LevelId[] = ['basic', 'intermediate', 'advanced']

export const CHAPTERS: ChapterMeta[] = [
  {
    id: '01-foundations',
    order: 1,
    level: 'basic',
    title: 'Chương 1: Cốt lõi Node.js Runtime & HTTP',
    shortTitle: '1. Node.js Runtime & HTTP',
    summary: 'Hiểu bản chất Event Loop, Non-blocking I/O, Streams/Buffer và tự dựng HTTP JSON server bằng node:http.',
    stackTags: ['Node.js 22', 'Event Loop', 'Streams', 'node:http'],
  },
  {
    id: '02-express-rest',
    order: 2,
    level: 'basic',
    title: 'Chương 2: REST API với Express 5, TypeScript & Zod',
    shortTitle: '2. Express 5 & Validation',
    summary: 'Xây dựng REST API phân lớp Routes -> Controllers -> Services, Middleware pipeline và xử lý lỗi tập trung.',
    stackTags: ['Express 5', 'TypeScript', 'Zod', 'AppError'],
  },
  {
    id: '03-postgresql',
    order: 3,
    level: 'intermediate',
    title: 'Chương 3: PostgreSQL Thực Chiến (Raw SQL → Prisma)',
    shortTitle: '3. PostgreSQL & Prisma',
    summary: 'Làm chủ Connection Pool, Parameterized Query chống SQLi, Transaction ACID, EXPLAIN ANALYZE và Prisma 1-N / N-N.',
    stackTags: ['PostgreSQL', 'pg', 'Transaction', 'Prisma ORM'],
  },
  {
    id: '04-auth-security',
    order: 4,
    level: 'intermediate',
    title: 'Chương 4: AuthN, AuthZ & Bảo Mật API',
    shortTitle: '4. JWT Auth & Security',
    summary: 'Băm mật khẩu scrypt, JWT Access + Refresh Token Rotation, RBAC/IDOR, Helmet, Rate Limit và OpenAPI/Swagger.',
    stackTags: ['JWT', 'Refresh Rotation', 'RBAC', 'Swagger'],
  },
  {
    id: '05-production',
    order: 5,
    level: 'advanced',
    title: 'Chương 5: Testing, Observability & Docker',
    shortTitle: '5. Testing, Logging & Docker',
    summary: 'Integration test với Vitest + Supertest, Structured Logging (Pino), Graceful Shutdown, Multi-stage Docker & CI.',
    stackTags: ['Vitest', 'Supertest', 'Pino', 'Docker CI'],
  },
  {
    id: '06-scaling',
    order: 6,
    level: 'advanced',
    title: 'Chương 6: Caching, Queue & Kiến trúc Mở Rộng',
    shortTitle: '6. Caching, Queue & Scaling',
    summary: 'Cache-Aside + chống Stampede, Async Job Queue + Idempotency-Key, Modular Monolith Event Bus và Token Bucket.',
    stackTags: ['Caching', 'Job Queue', 'Idempotency', 'Token Bucket'],
  },
]

export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL || '/'
  const cleanBase = base.endsWith('/') ? base : `${base}/`
  const cleanPath = path.replace(/^\/+/, '')
  return `${cleanBase}${cleanPath}`
}

export function lessonUrl(lesson: CollectionEntry<'lessons'>): string {
  return withBase(`lessons/${lesson.id}`)
}

export interface ChapterWithLessons extends ChapterMeta {
  lessons: CollectionEntry<'lessons'>[]
}

export function groupLessonsByChapter(
  lessons: CollectionEntry<'lessons'>[]
): ChapterWithLessons[] {
  const sorted = [...lessons].sort((a, b) => a.data.order - b.data.order)
  return CHAPTERS.map((chapter) => ({
    ...chapter,
    lessons: sorted.filter((lesson) => lesson.data.chapter === chapter.id),
  }))
}
