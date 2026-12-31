#!/usr/bin/env node
/**
 * What is known about the quality of each song, by video, for the limits in Browse and the player:
 *   honors: which of the published lists in data/honors.json it is on (from Wikipedia's pages about them)
 *   count:  how often the video has been watched on YouTube. The exact number from the first time it is looked up,
 *           which stays until it is a tenth off, so that the file doesn't change completely every day
 *   views:  the same as a step from 0 to 4
 *   video:  who put it on YouTube, or that it is a live performance
 *   hd:     the video is high definition
 *   loved:  how many of those who watched it liked it, as a step from 0 to 3. Compared with songs of the same
 *           channel, decade, fame and time on YouTube: hip-hop gets three times the likes of baroque music.
 *   moves:  the picture changes, instead of an album cover from start to end. YouTube keeps three small pictures from
 *           different moments of each video, and they are compared once, the first time a video is seen here.
 * Asking about 6,000 videos takes about 125 of YouTube's 10,000 daily units, and none of its searches.
 *
 * Usage: node scripts/build-song-facts.mjs
 */

import fs from 'fs'
import path from 'path'
import sharp from 'sharp'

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
const countOf = (now, before) => (before && Math.abs(now - before) < before / 10 ? before : now)
/** Lists and collections disagree a little about years. Further apart, it is another recording. */
const YEARS_APART = 2

const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'))
const songs = fs.readdirSync(path.join(DATA, 'sets')).filter(f => f.endsWith('.json'))
  .flatMap(f => read(`sets/${f}`).sets.flatMap(s => s.songs.map(song => ({ ...song, channel: f })))).filter(s => s.videoId)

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
    const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ part: 'snippet,statistics,contentDetails', id: batch.join(','), key: KEY })}`).catch(() => null)
    if (!r?.ok) continue
    for (const v of (await r.json()).items ?? []) videos.set(v.id, v)
  }
}))

function kindOf({ snippet: s }, song) {
  if (/\blive\b|\bin concert\b/i.test(`${s.title} ${song.album}`)) return 'live'
  if (s.description.startsWith('Provided to YouTube by') || / - Topic$|vevo$/i.test(s.channelTitle)) return 'label'
  // The artist's own channel, such as "Queen Official": the official video, or the label's audio.
  const own = plain(s.channelTitle.replace(/\b(official|music|channel|tv)\b/gi, ' '))
  return own && own === plain(song.artist) ? 'label' : 'other'
}

/** Steps for `loved`: the least loved quarter, the middle, the next quarter, and the most loved tenth. */
const LOVED = [0, 0.25, 0.65, 0.9]
/** A song keeps its step until it is this far past the edge, so that few change from day to day. */
const EDGE = 0.02

/** Where each video stands among all, from 0 to 1, by likes per view against what is usual for its kind. */
function lovedRanks() {
  const rows = [...new Map(songs.map(s => [s.videoId, s])).values()].flatMap(song => {
    const v = videos.get(song.videoId)
    const views = Number(v?.statistics.viewCount)
    if (!views || v.statistics.likeCount === undefined) return []
    const likes = Number(v.statistics.likeCount)
    const kinds = [song.channel, Math.floor((Number(song.year) || 0) / 10), v.snippet.publishedAt.slice(0, 4), Math.round(Math.log10(views) * 2)]
    return [{ id: song.videoId, views, likes, kinds, rate: Math.log((likes + 2.4) / (views + 300)) }]
  })
  if (!rows.length) return new Map()
  // How much each channel, decade and so on adds to the usual rate, each with the others taken out.
  const usual = rows.reduce((sum, r) => sum + r.rate, 0) / rows.length
  const adds = rows[0].kinds.map(() => new Map())
  const expected = r => r.kinds.reduce((sum, kind, i) => sum + (adds[i].get(kind) ?? 0), usual)
  for (let round = 0; round < 15; round++) {
    adds.forEach((add, i) => {
      const sums = new Map()
      for (const r of rows) {
        const [sum, n] = sums.get(r.kinds[i]) ?? [0, 0]
        sums.set(r.kinds[i], [sum + r.rate - expected(r) + (add.get(r.kinds[i]) ?? 0), n + 1])
      }
      for (const [kind, [sum, n]] of sums) add.set(kind, sum / (n + 10))
    })
  }
  // With few views, a handful of likes says little: 3,000 usual views are added to each.
  const score = r => { const rate = Math.exp(expected(r)); return (r.likes + rate * 3000) / (r.views + 3000) / rate }
  return new Map(rows.map(r => [r.id, score(r)]).sort((a, b) => a[1] - b[1]).map(([id], i) => [id, i / rows.length]))
}
const ranks = lovedRanks()
function lovedStep(id, before) {
  const rank = ranks.get(id)
  if (rank === undefined) return before
  const step = LOVED.findLastIndex(from => rank >= from)
  const stays = before !== undefined && rank >= LOVED[before] - EDGE && rank < (LOVED[before + 1] ?? 1) + EDGE
  return stays ? before : step
}

const old = fs.existsSync(FILE) ? read('song-facts.json') : {}

// ── Moving or still ─────────────────────────────────────────────────────────

/** Average difference in brightness, of 255, between two of the three pictures. Covers stay below 8, films are above 15. */
const MOVES = 12
async function moves(id) {
  try {
    const frames = await Promise.all([1, 2, 3].map(async n => {
      const r = await fetch(`https://i.ytimg.com/vi/${id}/${n}.jpg`, { signal: AbortSignal.timeout(15_000) })
      if (!r.ok) throw new Error(`${r.status}`)
      return sharp(Buffer.from(await r.arrayBuffer())).greyscale().resize(120, 90, { fit: 'fill' }).raw().toBuffer()
    }))
    const apart = (a, b) => a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0) / a.length
    return Math.max(apart(frames[0], frames[1]), apart(frames[1], frames[2]), apart(frames[0], frames[2])) > MOVES
  } catch {
    // Not known; it is tried again next time.
  }
}
const moving = new Map(ids.flatMap(id => (old[id]?.moves === undefined ? [] : [[id, old[id].moves]])))
const unseen = ids.filter(id => !moving.has(id))
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let id; (id = unseen.shift());) {
    const m = await moves(id)
    if (m !== undefined) moving.set(id, m)
  }
}))

const facts = new Map()
for (const song of songs) {
  const v = videos.get(song.videoId)
  const before = facts.get(song.videoId)
  const count = v?.statistics.viewCount ? countOf(Number(v.statistics.viewCount), old[song.videoId]?.count) : old[song.videoId]?.count
  const honors = [...new Set([...(before?.honors ?? []), ...honorsOf(song)])]
  facts.set(song.videoId, {
    ...(v
      ? { views: VIEWS.findLastIndex(n => (count ?? 0) >= n), count, video: before?.video === 'live' ? 'live' : kindOf(v, song), hd: v.contentDetails.definition === 'hd' }
      // YouTube didn't answer: what was known stays.
      : { views: old[song.videoId]?.views, count, video: old[song.videoId]?.video, hd: old[song.videoId]?.hd }),
    loved: lovedStep(song.videoId, old[song.videoId]?.loved),
    moves: moving.get(song.videoId),
    ...(honors.length ? { honors } : {}),
  })
}
fs.writeFileSync(FILE, `{\n${ids.map(id => `${JSON.stringify(id)}:${JSON.stringify(facts.get(id))}`).join(',\n')}\n}\n`)
console.log(`Song facts: ${ids.length} videos, ${videos.size} answered, ${[...facts.values()].filter(f => f.honors).length} on a list, ${[...moving.values()].filter(Boolean).length} of ${moving.size} with a moving picture.`)
