import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export function isMain(url: string): boolean {
  try {
    return !!process.argv[1] &&
      realpathSync(fileURLToPath(url)) === realpathSync(process.argv[1])
  } catch {
    return false
  }
}
