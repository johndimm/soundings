#!/usr/bin/env node
/**
 * What is known about the quality of each song, by video, for the limits in Browse and the player:
 *   honors: which of the published lists in data/honors.json it is on (from Wikipedia's pages about them)
 *   views:  how often the video has been watched on YouTube, as a step from 0 to 4
 *   count:  the same as a number, rounded down to two digits so that it doesn't change every day
 *   video:  who put it on YouTube, or that it is a live performance
 * Asking about 6,000 videos takes about 125 of YouTube's 10,000 daily units, and none of its searches.
 *
 * Usage: node scripts/build-song-facts.mjs
 */

import fs from 'fs'
import path from 'path'

const ROOT = path.join(import.meta.dirname, '..')
const DATA = process.env.SOUNDINGS_DATA_DIR || path.join(ROOT, 'data')
const FILE = path.join(DATA, 'song-facts.json')
const envFile = path.join(ROOT, '.env.local')
const KEY = process.env.YOUTUBE_API_KEY || (fs.existsSync(envFile) && fs.readFileSync(envFile, 'utf8').match(/^YOUTUBE_API_KEY=["']?(.*?)["']?\s*$/m)?.[1])
if (!KEY) {
  console.log('Song facts: no YouTube key, nothing done.')
  process.exit(0)
}

/** Steps for `views`: at least this many. */
const VIEWS = [0, 100_000, 1_000_000, 10_000_000, 100_000_000]
const twoDigits = n => {
  const unit = 10 ** Math.max(0, String(n).length - 2)
  return Math.floor(n / unit) * unit
}
/** Lists and collections disagree a little about years. Further apart, it is another recording. */
const YEARS_APART = 2

const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'))
const songs = fs.readdirSync(path.join(DATA, 'sets')).filter(f => f.endsWith('.json'))
  .flatMap(f => read(`sets/${f}`).sets.flatMap(s => s.songs)).filter(s => s.videoId)

// ── Lists ───────────────────────────────────────────────────────────────────

const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/&/g, 'and').replace(/['’"“”]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ')
  .replace(/\b(the|a|an|and|his|her|orchestra|band|with)\b/g, ' ').replace(/\s+/g, ' ').trim()
const words = s => new Set(plain(s).split(' ').filter(Boolean))
function sameArtist(a, b) {
  const [few, many] = [words(a), words(b)].sort((x, y) => x.size - y.size)
  return few.size > 0 && [...few].filter(w => many.has(w)).length / few.size >= 2 / 3
}
const lists = Object.entries(read('honors.json')).map(([name, entries]) => {
  const byTitle = new Map()
  for (const e of entries) {
    const key = `${e.album ? 'album' : 'song'}:${plain(e.title)}`
    byTitle.set(key, [...(byTitle.get(key) ?? []), e])
  }
  return { name, byTitle }
})
/** An honored album honors all its songs. */
const honorsOf = song => lists.filter(({ byTitle }) =>
  [['album', song.album], ['song', song.title]].some(([kind, title]) => plain(title) &&
    byTitle.get(`${kind}:${plain(title)}`)?.some(e =>
      sameArtist(e.artist, song.artist) && (!e.year || !song.year || Math.abs(e.year - song.year) <= YEARS_APART)),
  )).map(l => l.name)

// ── YouTube ─────────────────────────────────────────────────────────────────

const ids = [...new Set(songs.map(s => s.videoId))].sort()
const videos = new Map()
const batches = Array.from({ length: Math.ceil(ids.length / 50) }, (_, i) => ids.slice(i * 50, i * 50 + 50))
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let batch; (batch = batches.shift());) {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ part: 'snippet,statistics', id: batch.join(','), key: KEY })}`).catch(() => null)
    if (!r?.ok) continue
    for (const v of (await r.json()).items ?? []) videos.set(v.id, v)
  }
}))

function kindOf({ snippet: s }, song) {
  if (/\blive\b|\bin concert\b/i.test(`${s.title} ${song.album}`)) return 'live'
  return s.description.startsWith('Provided to YouTube by') || / - Topic$|vevo$/i.test(s.channelTitle) ? 'label' : 'other'
}

const old = fs.existsSync(FILE) ? read('song-facts.json') : {}
const facts = new Map()
for (const song of songs) {
  const v = videos.get(song.videoId)
  const before = facts.get(song.videoId)
  const honors = [...new Set([...(before?.honors ?? []), ...honorsOf(song)])]
  facts.set(song.videoId, {
    ...(v
      ? { views: VIEWS.findLastIndex(n => (Number(v.statistics.viewCount) || 0) >= n), count: v.statistics.viewCount && twoDigits(Number(v.statistics.viewCount)), video: before?.video === 'live' ? 'live' : kindOf(v, song) }
      // YouTube didn't answer: what was known stays.
      : { views: old[song.videoId]?.views, count: old[song.videoId]?.count, video: old[song.videoId]?.video }),
    ...(honors.length ? { honors } : {}),
  })
}
fs.writeFileSync(FILE, `{\n${ids.map(id => `${JSON.stringify(id)}:${JSON.stringify(facts.get(id))}`).join(',\n')}\n}\n`)
console.log(`Song facts: ${ids.length} videos, ${videos.size} answered, ${[...facts.values()].filter(f => f.honors).length} on a list.`)
