#!/usr/bin/env node
/**
 * Find videoIds in the set files that YouTube no longer serves, using oEmbed (free, no API key or quota).
 *
 * Usage: node scripts/check-embeds.mjs [--fix]
 *   --fix clears those videoIds, so resolve-youtube.mjs looks for replacements.
 *
 * Only a definite answer from YouTube counts. Timeouts, rate limits and server errors leave the song alone.
 */

import { readFileSync, writeFileSync, readdirSync } from 'fs'
import { join } from 'path'

const SETS_DIR = join(import.meta.dirname, '..', 'data', 'sets')
const FIX = process.argv.includes('--fix')
const CONCURRENCY = 16
/** More than this at once means something is wrong with the check, not with the videos. */
const MAX_GONE_SHARE = 0.05

async function check(videoId) {
  try {
    const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
    const { status } = await fetch(url, { signal: AbortSignal.timeout(8000) })
    return status === 200 ? 'ok' : [400, 401, 403, 404].includes(status) ? 'gone' : 'unknown'
  } catch {
    return 'unknown'
  }
}

const files = readdirSync(SETS_DIR).filter(f => f.endsWith('.json')).map(f => {
  const path = join(SETS_DIR, f)
  return { path, data: JSON.parse(readFileSync(path, 'utf8')) }
})
const songsIn = data => data.sets.flatMap(s => s.songs)
const ids = [...new Set(files.flatMap(f => songsIn(f.data)).map(s => s.videoId).filter(Boolean))]

const results = new Map()
const todo = [...ids]
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  for (let id; (id = todo.pop()); ) results.set(id, await check(id))
}))
// Ask again before believing it: clearing a good link costs a search.
for (const id of ids) if (results.get(id) === 'gone') results.set(id, await check(id))

const count = r => ids.filter(id => results.get(id) === r).length
const gone = count('gone')
console.log(`Checked ${ids.length} videos: ${count('ok')} fine, ${gone} gone, ${count('unknown')} no clear answer`)

if (gone > ids.length * MAX_GONE_SHARE) {
  console.error('Too many to be true; nothing changed.')
  process.exit(1)
}

for (const { path, data } of files) {
  const dead = songsIn(data).filter(s => results.get(s.videoId) === 'gone')
  for (const s of dead) {
    console.log(`  gone: ${data.category}: ${s.artist} — ${s.title} (${s.videoId})`)
    if (FIX) s.videoId = null
  }
  if (FIX && dead.length) writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
}
