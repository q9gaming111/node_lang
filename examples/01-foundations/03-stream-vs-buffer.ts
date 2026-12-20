import { createReadStream, createWriteStream } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { isMain } from '../_shared/is-main.js'

export interface StreamComparison {
  fileBytes: number
  bufferedBytes: number
  streamedBytes: number
  chunksProcessed: number
}

/**
 * So sánh đọc toàn bộ file vào RAM (Buffer) với xử lý từng mảnh nhỏ (Stream + pipeline).
 * Stream giữ lượng RAM ổn định ngay cả khi file nặng hàng trăm MB.
 */
export async function compareBufferAndStream(sizeMb = 2): Promise<StreamComparison> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'node-be-stream-'))
  const sampleFile = path.join(dir, 'payload.txt')
  const line = 'nodejs-backend-stream-demo-line-0123456789\n'
  const repeatCount = Math.ceil((sizeMb * 1024 * 1024) / line.length)

  try {
    // 1. Tạo file mẫu bằng Readable -> WriteStream
    async function* generateLines() {
      for (let i = 0; i < repeatCount; i++) yield line
    }
    await pipeline(Readable.from(generateLines()), createWriteStream(sampleFile))

    // 2. Cách 1: Đọc toàn bộ vào RAM (Buffer)
    const fullBuffer = await readFile(sampleFile)

    // 3. Cách 2: Đọc từng chunk 64KB bằng Stream + Transform đếm byte
    let streamedBytes = 0
    let chunksProcessed = 0
    const counter = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        streamedBytes += chunk.byteLength
        chunksProcessed += 1
        cb(null)
      },
    })
    await pipeline(createReadStream(sampleFile, { highWaterMark: 64 * 1024 }), counter)

    return {
      fileBytes: fullBuffer.byteLength,
      bufferedBytes: fullBuffer.byteLength,
      streamedBytes,
      chunksProcessed,
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

if (isMain(import.meta.url)) {
  const stats = await compareBufferAndStream(2)
  console.log('So sánh Buffer vs Stream (2MB):', stats)
}
