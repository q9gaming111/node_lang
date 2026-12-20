import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '..')
const LESSONS_DIR = path.join(ROOT, 'src', 'content', 'lessons')

function collectMarkdownFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) results.push(...collectMarkdownFiles(full))
    else if (entry.name.endsWith('.md')) results.push(full)
  }
  return results.sort()
}

describe('Astro Lesson Content & Example Integrity', () => {
  const lessonFiles = collectMarkdownFiles(LESSONS_DIR)

  it('contains all 18 structured backend lessons across 6 chapters', () => {
    expect(lessonFiles).toHaveLength(18)
  })

  it('has unique sequential orders 1..18, valid https officialDocs, and existing example files', () => {
    const orders: number[] = []
    let totalExamples = 0

    for (const filePath of lessonFiles) {
      const content = readFileSync(filePath, 'utf8')
      const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
      expect(fmMatch, `Missing frontmatter in ${filePath}`).toBeTruthy()
      const fm = fmMatch![1]

      const orderMatch = fm.match(/^order:\s*(\d+)/m)
      expect(orderMatch, `Missing order in ${filePath}`).toBeTruthy()
      orders.push(Number(orderMatch![1]))

      const exampleFiles = [...fm.matchAll(/^\s+file:\s*(.+)$/gm)].map((m) => m[1].trim())
      expect(
        exampleFiles.length,
        `Expected 1-2 examples in ${filePath}`
      ).toBeGreaterThanOrEqual(1)
      expect(exampleFiles.length, `Expected 1-2 examples in ${filePath}`).toBeLessThanOrEqual(2)

      for (const rel of exampleFiles) {
        totalExamples += 1
        const abs = path.join(ROOT, rel)
        expect(existsSync(abs), `Missing example file referenced in ${filePath}: ${rel}`).toBe(true)
      }

      const docUrls = [...fm.matchAll(/^\s+url:\s*(.+)$/gm)].map((m) => m[1].trim())
      expect(docUrls.length, `Expected officialDocs in ${filePath}`).toBeGreaterThanOrEqual(1)
      for (const url of docUrls) {
        expect(url.startsWith('https://'), `Invalid URL ${url} in ${filePath}`).toBe(true)
      }
    }

    orders.sort((a, b) => a - b)
    expect(orders).toEqual(Array.from({ length: 18 }, (_, i) => i + 1))
    expect(totalExamples).toBeGreaterThanOrEqual(24)
  })
})
