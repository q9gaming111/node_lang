const rawExampleModules = import.meta.glob<string>(
  [
    '../../examples/**/*.ts',
    '../../examples/**/*.yml',
    '../../examples/**/*.example',
    '../../prisma/schema.prisma',
  ],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
)

const normalizedExamples = new Map<string, string>()

for (const [key, content] of Object.entries(rawExampleModules)) {
  const normalized = key.replace(/\\/g, '/').replace(/^(\.\.\/)+/, '')
  normalizedExamples.set(normalized, content.trimEnd())
}

export function getExampleSource(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\.\//, '')
  const source = normalizedExamples.get(normalized)
  if (source === undefined) {
    throw new Error(
      `[examples] Không tìm thấy file ví dụ "${relativePath}". Các file hiện có: ${Array.from(normalizedExamples.keys()).join(', ')}`
    )
  }
  return source
}

export function listAvailableExamples(): string[] {
  return Array.from(normalizedExamples.keys()).sort()
}
