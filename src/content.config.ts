import { defineCollection, z } from 'astro:content'
import { glob } from 'astro/loaders'

const lessons = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/lessons' }),
  schema: z.object({
    order: z.number().int().min(1),
    chapter: z.enum([
      '01-foundations',
      '02-express-rest',
      '03-postgresql',
      '04-auth-security',
      '05-production',
      '06-scaling',
    ]),
    level: z.enum(['basic', 'intermediate', 'advanced']),
    title: z.string(),
    summary: z.string(),
    duration: z.string(),
    tags: z.array(z.coerce.string()),
    objectives: z.array(z.string()).min(2),
    examples: z
      .array(
        z.object({
          title: z.string(),
          file: z.string(),
          lang: z.enum(['ts', 'prisma', 'dockerfile', 'yaml']).default('ts'),
          runCommand: z.string().optional(),
          testHint: z.string().optional(),
          explanation: z.string(),
        })
      )
      .min(1)
      .max(2),
    officialDocs: z.array(
      z.object({
        label: z.string(),
        url: z.string().url(),
      })
    ),
    exercises: z.array(z.string()).min(1),
  }),
})

export const collections = { lessons }
