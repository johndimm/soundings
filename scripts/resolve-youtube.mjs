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

// Stats
let searched = 0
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

/** Search YouTube for a song. Returns videoId or null. */
async function searchYouTube(query) {
  const params = new URLSearchParams({
    part: 'snippet',
    q: query,
    type: 'video',
    videoEmbeddable: 'true',
    maxResults: '5',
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

  // Try each result, verify with oEmbed
  let unclear = false
  for (const item of items) {
    const videoId = item.id?.videoId
    if (!videoId) continue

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
  .map(f => [f, JSON.parse(fs.readFileSync(path.join(SETS_DIR, f), 'utf8')).sets.flatMap(s => s.songs).filter(s => !s.videoId).length])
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

for (const file of files) {
  const filePath = path.join(SETS_DIR, file)
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  let fileModified = false
  let fileFound = 0
  let fileNotFound = 0
  let fileSkipped = 0

  for (const set of data.sets) {
    for (const song of set.songs) {
      if (song.videoId) {
        alreadyResolved++
        fileSkipped++
        continue
      }

      if (searched >= SEARCH_LIMIT || quotaError) {
        break
      }

      const query = `${song.artist} - ${song.title}`
      searched++

      const result = await searchYouTube(query)

      if (quotaError) {
        console.log(`\n⚠ Quota exceeded after ${searched} searches. Saving progress...`)
        break
      }

      if (result.videoId) {
        song.videoId = result.videoId
        fileModified = true
        found++
        fileFound++
        // Don't log every success — just periodic updates
        if (found % 10 === 0) {
          const rate = ((found / searched) * 100).toFixed(1)
          console.log(`  ... ${searched} searched, ${found} found (${rate}%), ${notFound} not found`)
        }
      } else if (result.reason !== 'no_embeddable_result') {
        // The search itself failed, which says nothing about the song. Leave it for the next run.
        console.log(`  ? ${query.slice(0, 70)} — ${result.reason}`)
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

    if (searched >= SEARCH_LIMIT || quotaError) break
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

  const total = fileFound + fileNotFound + fileSkipped
  if (fileFound > 0 || fileNotFound > 0) {
    console.log(`${file}: ${fileFound} found, ${fileNotFound} not found, ${fileSkipped} skipped (${total} total)`)
  }

  if (searched >= SEARCH_LIMIT || quotaError) break
}

// Summary
console.log(`\n=== Summary ===`)
console.log(`Searches used: ${searched}`)
console.log(`Found: ${found}`)
console.log(`Not found: ${notFound}`)
console.log(`oEmbed rejections: ${oembedFailed}`)
console.log(`Already resolved: ${alreadyResolved}`)
const hitRate = searched > 0 ? ((found / searched) * 100).toFixed(1) : 'n/a'
console.log(`Hit rate: ${hitRate}%`)
if (quotaError) {
  console.log(`\n⚠ Stopped early due to quota. Run again tomorrow to continue.`)
}
const remaining = totalNeedResolve - found - notFound
if (remaining > 0 && !quotaError) {
  console.log(`\n${remaining} songs still need resolution (run again to continue).`)
}
