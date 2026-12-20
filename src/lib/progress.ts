export const PROGRESS_STORAGE_KEY = 'nodejs-be-astro:progress-v1'
export const PROGRESS_EVENT = 'nodejs-progress-changed'

export interface ProgressSnapshot {
  version: 1
  updatedAt: string
  completedLessons: string[]
}

export function loadCompletedLessons(validIds?: Set<string>): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as Partial<ProgressSnapshot>
    if (!Array.isArray(parsed.completedLessons)) return []
    const unique = Array.from(
      new Set(parsed.completedLessons.filter((id): id is string => typeof id === 'string'))
    )
    return validIds ? unique.filter((id) => validIds.has(id)) : unique
  } catch {
    return []
  }
}

export function saveCompletedLessons(ids: string[]): ProgressSnapshot {
  const unique = Array.from(new Set(ids)).sort()
  const snapshot: ProgressSnapshot = {
    version: 1,
    updatedAt: new Date().toISOString(),
    completedLessons: unique,
  }
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(snapshot))
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: snapshot }))
  }
  return snapshot
}

export function toggleLessonProgress(lessonId: string, validIds?: Set<string>): boolean {
  const current = new Set(loadCompletedLessons(validIds))
  let completed: boolean
  if (current.has(lessonId)) {
    current.delete(lessonId)
    completed = false
  } else {
    current.add(lessonId)
    completed = true
  }
  saveCompletedLessons(Array.from(current))
  return completed
}

export function resetLessonProgress(): void {
  saveCompletedLessons([])
}

export function exportProgressJson(validIds?: Set<string>): void {
  const completedLessons = loadCompletedLessons(validIds)
  const snapshot: ProgressSnapshot = {
    version: 1,
    updatedAt: new Date().toISOString(),
    completedLessons,
  }
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  const date = new Date().toISOString().slice(0, 10)
  anchor.href = url
  anchor.download = `nodejs-be-progress-${date}.json`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function importProgressJson(
  rawText: string,
  validIds: Set<string>
): { ok: true; count: number } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawText) as Partial<ProgressSnapshot>
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.version !== 1 ||
      !Array.isArray(parsed.completedLessons)
    ) {
      return {
        ok: false,
        error: 'File JSON không đúng định dạng (cần version: 1 và mảng completedLessons).',
      }
    }
    const filtered = Array.from(
      new Set(
        parsed.completedLessons.filter(
          (id): id is string => typeof id === 'string' && validIds.has(id)
        )
      )
    )
    saveCompletedLessons(filtered)
    return { ok: true, count: filtered.length }
  } catch {
    return { ok: false, error: 'Không thể đọc JSON — vui lòng kiểm tra lại file đã chọn.' }
  }
}
