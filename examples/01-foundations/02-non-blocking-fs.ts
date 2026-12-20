import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { isMain } from '../_shared/is-main.js'

export interface ParallelReadResult {
  filesRead: number
  totalBytes: number
  elapsedMs: number
}

/**
 * Đọc nhiều file song song bằng fs/promises + Promise.all
 * thay vì đọc tuần tự bằng readFileSync (làm nghẽn Event Loop).
 */
export async function readFilesInParallel(fileCount = 4): Promise<ParallelReadResult> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'node-be-fs-'))
  try {
    const filePaths = Array.from({ length: fileCount }, (_, i) =>
      path.join(dir, `item-${i + 1}.json`)
    )

    await Promise.all(
      filePaths.map((filePath, idx) =>
        writeFile(filePath, JSON.stringify({ id: idx + 1, ok: true }), 'utf8')
      )
    )

    const start = process.hrtime.bigint()
    const buffers = await Promise.all(filePaths.map((filePath) => readFile(filePath)))
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1_000_000

    const totalBytes = buffers.reduce((sum, buf) => sum + buf.byteLength, 0)
    return { filesRead: buffers.length, totalBytes, elapsedMs: Number(elapsedMs.toFixed(2)) }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

if (isMain(import.meta.url)) {
  const result = await readFilesInParallel(6)
  console.log('Kết quả đọc song song non-blocking:', result)
}
