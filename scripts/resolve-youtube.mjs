#!/usr/bin/env node
/**
 * Batch-resolve songs in data/sets/*.json to YouTube video IDs.
 *
 * Usage:
 *   node scripts/resolve-youtube.mjs              # resolve all (up to daily quota)
 *   node scripts/resolve-youtube.mjs --dry-run    # just count what needs resolving
 *   node scripts/resolve-youtube.mjs --category blues  # one category only
 *   node scripts/resolve-youtube.mjs --limit 50   # stop after N searches
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SETS_DIR = path.join(__dirname, '..', 'data', 'sets')

// Load .env.local
const envPath = path.join(__dirname, '..', '.env.local')
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq)
    const val = trimmed.slice(eq + 1)
    if (!process.env[key]) process.env[key] = val
  }
}

const API_KEY = process.env.YOUTUBE_API_KEY
if (!API_KEY) {
  console.error('YOUTUBE_API_KEY not found in .env.local')
  process.exit(1)
}

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3'

const args = process.argv.slice(2)
const DRY_RUN = args.includes('--dry-run')
const categoryFlag = args.indexOf('--category')
const CATEGORY_FILTER = categoryFlag !== -1 ? args[categoryFlag + 1] : null
const limitFlag = args.indexOf('--limit')
const SEARCH_LIMIT = limitFlag !== -1 ? parseInt(args[limitFlag + 1], 10) : 1100

const REMOVED_LOG = path.join(__dirname, '..', 'data', 'removed-tracks.jsonl')

// Songs whose video is the wrong one (a cover, a lesson, another song). Each is searched for once more;
// the current video stays unless a better one turns up.
const WRONG_FILE = path.join(__dirname, '..', 'data', 'wrong-videos.json')
let wrongVideos = fs.existsSync(WRONG_FILE) ? JSON.parse(fs.readFileSync(WRONG_FILE, 'utf8')) : []
const wrongEntry = (file, song) => song.videoId &&
  wrongVideos.find(w => w.file === file && w.videoId === song.videoId && w.song === `${song.artist} - ${song.title}`)
let replaced = 0

// Stats
let searched = 0
let tried = 0
let found = 0
let notFound = 0
let alreadyResolved = 0
let oembedFailed = 0
let quotaError = false

function decodeHtml(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
}

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms))
}

/** oEmbed check — free, no quota. True if embeddable, false if not, null if YouTube gave no clear answer. */
async function checkOembed(videoId) {
  try {
    const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) })
    if (res.ok) return true
    return [400, 401, 403, 404].includes(res.status) ? false : null
  } catch {
    return null
  }
}

const words = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '')
  .split(/[^a-z0-9]+/).filter(w => w.length > 2 && w !== 'the' && w !== 'and')
/** Share of the words in `wanted` that appear in `text`. */
function overlap(wanted, text) {
  const w = words(wanted)
  const t = words(text).join(' ')
  return w.length ? w.filter(x => t.includes(x)).length / w.length : 1
}

/** Catalog numbers of a classical piece (K. 279, BWV 812), and the movement (I. or 1.). */
const catalog = s => [...s.matchAll(/\b(?:KV?|Kk|BWV)\.?\s*(\d+)[a-z]?(?:\s*[/+]\s*(\d+))?/gi)].flatMap(m => [m[1], m[2]]).filter(Boolean)
const movement = s => {
  const m = s.match(/[:,\-–—]\s*([IVX]+|\d{1,2})\.\s*[A-Z]/)?.[1]
  return m && (Number(m) || ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'].indexOf(m))
}
/** Two movements of a sonata share nearly all the words of their titles, so these numbers decide. */
function otherPiece(wanted, title) {
  const [a, b, m, n] = [catalog(wanted), catalog(title), movement(wanted), movement(title)]
  // Without a catalog number, "Spanish Dance No. 5" still isn't No. 2.
  const [x, y] = [wanted, title].map(t => [...t.matchAll(/\bNo\.?\s*(\d+)/gi)].map(m => m[1]))
  if (!a.length && !b.length && x.length && y.length && !x.some(k => y.includes(k))) return true
  return (a.length > 0 && b.length > 0 && !a.some(x => b.includes(x))) || Boolean(m && n && m !== n)
}

/** Is this video the song itself, and not a cover, a lesson, a reaction, a whole album or something unrelated? */
function isTheSong(video, song) {
  const { title, channelTitle, description } = video.snippet
  const [, h, m, sec] = video.contentDetails.duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) ?? []
  const seconds = (Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(sec) || 0)
  const region = video.contentDetails.regionRestriction
  const playsInUS = !region?.blocked?.includes('US') && (!region?.allowed || region.allowed.includes('US'))
  const other = /\b(cover|karaoke|reaction|reacts|review|tutorial|lesson|first listen|full album|remix|slowed|backing track|play[ -]?along|sheet music|tabs|accompaniment|musical analysis)\b/i
  // "Schubert (Jorge Bolet)": every Schubert video has Schubert in it, so the pianist has to match.
  const player = song.artist.match(/\(([^)]+)\)$/)?.[1].split(', ').pop() ?? song.artist
  return playsInUS && seconds >= 40 &&
    // Longer than that is nearly always a whole album, unless the label put it there as one piece.
    (seconds <= 25 * 60 || (seconds <= 50 * 60 && description.startsWith('Provided to YouTube by'))) &&
    (!other.test(title) || other.test(song.title)) &&
    overlap(song.title, title) >= 0.6 && !otherPiece(song.title, decodeHtml(title)) &&
    // Labels sometimes name a series or a collector instead of the artist; then the album has to match.
    (overlap(player, `${title} ${channelTitle} ${description}`) >= 0.5 ||
      (description.startsWith('Provided to YouTube by') && !!song.album && overlap(song.album, description) >= 0.75))
}

/** Did the record label or the artist put this video on YouTube? */
function isOfficial({ snippet: { channelTitle, description } }, song) {
  const name = s => words(s.replace(/\b(official|music|channel|tv)\b/gi, ' ')).join(' ')
  return description.startsWith('Provided to YouTube by') || / - Topic$|vevo$/i.test(channelTitle) ||
    (name(channelTitle) !== '' && name(channelTitle) === name(song.artist))
}

/** Search YouTube for a song. Returns videoId or null. */
async function searchYouTube(query, song, taken) {
  const params = new URLSearchParams({
    part: 'snippet',
    q: query,
    type: 'video',
    videoEmbeddable: 'true',
    maxResults: '10',
    key: API_KEY,
  })

  const res = await fetch(`${YOUTUBE_API_BASE}/search?${params}`)

  if (!res.ok) {
    if (res.status === 429) {
      quotaError = true
      return { videoId: null, reason: 'http_429' }
    }
    if (res.status === 403) {
      const body = await res.json().catch(() => null)
      const reason = body?.error?.errors?.[0]?.reason
      if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') {
        quotaError = true
        return { videoId: null, reason: 'quota_exceeded' }
      }
      return { videoId: null, reason: `forbidden: ${reason}` }
    }
    return { videoId: null, reason: `http_${res.status}` }
  }

  const data = await res.json()
  const items = data.items ?? []
  if (items.length === 0) return { videoId: null, reason: 'search_empty' }

  const details = await fetch(`${YOUTUBE_API_BASE}/videos?${new URLSearchParams({
    part: 'snippet,contentDetails', id: items.map(i => i.id?.videoId).filter(Boolean).join(','), key: API_KEY,
  })}`)
  if (!details.ok) return { videoId: null, reason: `details_http_${details.status}` }
  const videos = ((await details.json()).items ?? []).filter(v => !taken.has(v.id) && isTheSong(v, song))
  const matching = new Set(videos.map(v => v.id))
  // The label's or the artist's own video first; otherwise YouTube's order.
  const official = new Set(videos.filter(v => isOfficial(v, song)).map(v => v.id))
  items.sort((a, b) => official.has(b.id?.videoId) - official.has(a.id?.videoId))
  if (matching.size === 0) return { videoId: null, reason: 'no_match' }

  // Try each result, verify with oEmbed
  let unclear = false
  for (const item of items) {
    const videoId = item.id?.videoId
    if (!videoId || !matching.has(videoId)) continue

    const embeddable = await checkOembed(videoId)
    if (embeddable) {
      const title = decodeHtml(item.snippet?.title ?? '')
      const channel = decodeHtml(item.snippet?.channelTitle ?? '')
      return { videoId, title, channel }
    }
    if (embeddable === null) unclear = true
    oembedFailed++
  }

  return { videoId: null, reason: unclear ? 'oembed_unavailable' : 'no_embeddable_result' }
}

// Load all set files
const files = fs.readdirSync(SETS_DIR)
  .filter(f => f.endsWith('.json'))
  .filter(f => !CATEGORY_FILTER || f.replace('.json', '') === CATEGORY_FILTER)
  // Fewest gaps first, so replacing a few dead links doesn't wait behind a channel that is mostly missing.
  .map(f => [f, JSON.parse(fs.readFileSync(path.join(SETS_DIR, f), 'utf8')).sets.flatMap(s => s.songs).filter(s => s.videoId).length])
  .sort(([a, m], [b, n]) => m - n || a.localeCompare(b))
  .map(([f]) => f)

if (files.length === 0) {
  console.error(`No JSON files found${CATEGORY_FILTER ? ` matching "${CATEGORY_FILTER}"` : ''}`)
  process.exit(1)
}

// Count totals
let totalSongs = 0
let totalNeedResolve = 0
for (const file of files) {
  const data = JSON.parse(fs.readFileSync(path.join(SETS_DIR, file), 'utf8'))
  for (const set of data.sets) {
    for (const song of set.songs) {
      totalSongs++
      if (!song.videoId) totalNeedResolve++
    }
  }
}

console.log(`\n=== YouTube Batch Resolver ===`)
console.log(`Files: ${files.length}`)
console.log(`Total songs: ${totalSongs}`)
console.log(`Already resolved: ${totalSongs - totalNeedResolve}`)
console.log(`Need resolving: ${totalNeedResolve}`)
console.log(`Search limit: ${SEARCH_LIMIT}`)
if (DRY_RUN) {
  console.log(`\n(dry run — no API calls)`)
  process.exit(0)
}

console.log(`\nStarting resolution...\n`)

// The channels take turns, so that each new one has something to play after the first day.
// Songs that were searched for in vain before (missed) come after all the others.
const TURN = 60
const triedToday = new Set()
const turns = [false, true].flatMap(missed => files.map(file => ({ file, missed })))

for (const { file, missed } of turns) {
  let thisTurn = 0
  const filePath = path.join(SETS_DIR, file)
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  let fileModified = false
  let fileFound = 0
  let fileNotFound = 0
  let fileSkipped = 0

  for (const set of data.sets) {
    for (const song of set.songs) {
      const wrong = wrongEntry(file, song)
      if (song.videoId && !wrong) {
        alreadyResolved++
        fileSkipped++
        continue
      }

      if (searched >= SEARCH_LIMIT || quotaError) {
        break
      }

      const key = `${file}/${set.title}/${song.artist}/${song.title}`
      if (triedToday.has(key) || (!wrong && Boolean(song.missed) !== missed)) continue
      if (thisTurn === TURN) {
        // Another turn, before the songs that were missed.
        const at = missed ? -1 : turns.findIndex(t => t.missed)
        turns.splice(at < 0 ? turns.length : at, 0, { file, missed })
        thisTurn++
      }
      if (thisTurn > TURN) break
      thisTurn++
      triedToday.add(key)

      const query = `${song.artist} - ${song.title}`
      // YouTube sometimes answers "no results" for one wording of a song it does have.
      let result
      for (const q of [query, `${song.title} by ${song.artist}`, song.album ? `${song.title} ${song.album}` : `${song.artist} ${song.title} original recording`]) {
        if (searched >= SEARCH_LIMIT) break
        searched++
        // Nor is one video two tracks of the same set.
        result = await searchYouTube(q, song, new Set(set.songs.filter(s => s.videoId).map(s => s.videoId)))
        if (quotaError || !['search_empty', 'no_match'].includes(result.reason)) break
        await sleep(500)
      }

      if (quotaError) {
        console.log(`\n⚠ Quota exceeded after ${searched} searches. Saving progress...`)
        break
      }

      if (wrong) {
        // Ask again another day only if the search itself failed.
        if (!result.videoId && !['search_empty', 'no_match', 'no_embeddable_result'].includes(result.reason)) { console.log(`  ? ${query.slice(0, 70)} — ${result.reason}`); continue }
        wrongVideos = wrongVideos.filter(w => w !== wrong)
        if (result.videoId) {
          song.videoId = result.videoId
          fileModified = true
          replaced++
        }
        console.log(`  ${result.videoId ? '↻ replaced' : '= no better video for'} ${query.slice(0, 70)}`)
        await sleep(500)
        continue
      }

      tried++
      if (result.videoId) {
        song.videoId = result.videoId
        delete song.missed
        fileModified = true
        found++
        fileFound++
        // Don't log every success — just periodic updates
        if (found % 10 === 0) {
          const rate = ((found / tried) * 100).toFixed(0)
          console.log(`  ... ${found} of ${tried} songs found (${rate}%), ${tried - found - notFound} to try again another day, ${notFound} removed; ${searched} searches`)
        }
      } else if (result.reason !== 'no_embeddable_result') {
        // The search failed or didn't turn the song up, which says nothing about the song. Leave it for the next run.
        console.log(`  ? ${query.slice(0, 70)} — ${result.reason}`)
        if (['search_empty', 'no_match'].includes(result.reason)) {
          song.missed = (song.missed ?? 0) + 1
          fileModified = true
        }
      } else {
        song._removeFailed = true
        fileModified = true
        notFound++
        fileNotFound++
        const entry = { artist: song.artist, title: song.title, set: set.title, file, reason: result.reason, date: new Date().toISOString().slice(0, 10) }
        fs.appendFileSync(REMOVED_LOG, JSON.stringify(entry) + '\n')
        console.log(`  ✗ ${query.slice(0, 70)} — ${result.reason}`)
      }

      // Rate limit: ~2 searches/second to avoid 429s
      await sleep(500)
    }

    if (searched >= SEARCH_LIMIT || quotaError || thisTurn > TURN) break
  }

  if (fileModified) {
    // Remove songs that failed resolution
    for (const set of data.sets) {
      const before = set.songs.length
      set.songs = set.songs.filter(s => !s._removeFailed)
      const removed = before - set.songs.length
      if (removed > 0) {
        console.log(`  Removed ${removed} unfetchable track(s) from "${set.title}"`)
      }
    }
    // Remove empty sets
    data.sets = data.sets.filter(s => s.songs.length > 0)
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n')
  }

  fs.writeFileSync(WRONG_FILE, JSON.stringify(wrongVideos, null, 1) + '\n')

  const total = fileFound + fileNotFound + fileSkipped
  if (fileFound > 0 || fileNotFound > 0) {
    console.log(`${file}: ${fileFound} found, ${fileNotFound} not found, ${fileSkipped} skipped (${total} total)`)
  }

  if (searched >= SEARCH_LIMIT || quotaError) break
}

// Summary
console.log(`\n=== Summary ===`)
console.log(`Searches used: ${searched}`)
console.log(`Songs found: ${found} of ${tried}`)
console.log(`To try again another day: ${tried - found - notFound}`)
console.log(`Removed, because no video of it plays outside YouTube: ${notFound}`)
console.log(`Wrong videos replaced: ${replaced}, still to try: ${wrongVideos.length}`)
console.log(`oEmbed rejections: ${oembedFailed}`)
console.log(`Already resolved: ${alreadyResolved}`)
if (quotaError) {
  console.log(`\n⚠ Stopped early due to quota. Run again tomorrow to continue.`)
}
const remaining = totalNeedResolve - found - notFound
if (remaining > 0 && !quotaError) {
  console.log(`\n${remaining} songs still need resolution (run again to continue).`)
}
