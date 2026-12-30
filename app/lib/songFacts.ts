import { readFileSync } from 'fs'
import { join } from 'path'
import { LOVED_STEPS, MOVES, PICTURES, VIDEO_KINDS, VIEW_STEPS } from '@/app/lib/songFactNames'

type Facts = { views?: number; count?: number; video?: keyof typeof VIDEO_KINDS; honors?: string[]; loved?: number; hd?: boolean; moves?: boolean }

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
    loved: f.loved === undefined ? '' : LOVED_STEPS[f.loved],
    moves: f.moves === undefined ? '' : f.moves ? MOVES.yes : MOVES.no,
    picture: f.hd === undefined ? '' : f.hd ? PICTURES.hd : PICTURES.other,
  }
}
