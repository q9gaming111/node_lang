import type { APIRoute } from 'astro'
import { getCollection } from 'astro:content'
import { CHAPTERS, LEVELS, lessonUrl } from '../lib/curriculum'

export const GET: APIRoute = async () => {
  const lessons = (await getCollection('lessons')).sort((a, b) => a.data.order - b.data.order)
  const payload = lessons.map((lesson) => {
    const chapter = CHAPTERS.find((c) => c.id === lesson.data.chapter)
    const level = LEVELS[lesson.data.level]
    return {
      order: lesson.data.order,
      title: lesson.data.title,
      summary: lesson.data.summary,
      chapterTitle: chapter?.shortTitle ?? lesson.data.chapter,
      levelLabel: level.label,
      tags: lesson.data.tags,
      url: lessonUrl(lesson),
    }
  })

  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
