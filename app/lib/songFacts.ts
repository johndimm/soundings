import { readFileSync } from 'fs'
import { join } from 'path'
import { VIDEO_KINDS, VIEW_STEPS } from '@/app/lib/songFactNames'

type Facts = { views?: number; count?: number; video?: keyof typeof VIDEO_KINDS; honors?: string[] }

let facts: Record<string, Facts> | null = null

/** What scripts/build-song-facts.mjs found out about a video, in words, '' for what isn't known. */
export function songFacts(videoId: string | null | undefined) {
  if (!facts) {
    try {
      facts = JSON.parse(readFileSync(join(process.cwd(), 'data', 'song-facts.json'), 'utf8')) as Record<string, Facts>
    } catch {
      facts = {}
    }
  }
  const f = (videoId && facts[videoId]) || {}
  return {
    honors: f.honors?.join(', ') ?? '',
    views: f.views === undefined ? '' : VIEW_STEPS[f.views],
    viewCount: f.count,
    video: f.video ? VIDEO_KINDS[f.video] : '',
  }
}
