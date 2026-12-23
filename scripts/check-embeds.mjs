#!/usr/bin/env node
/**
 * Check which videoIds in the set files can actually be embedded.
 * Uses YouTube's oEmbed endpoint (free, no API key needed).
 *
 * Usage: node scripts/check-embeds.mjs [--fix]
 *   Without --fix: reports non-embeddable videos
 *   With --fix: removes non-embeddable videoIds from set files
 */

import { readFileSync, writeFileSync, readdirSync } from 'fs'
import { join } from 'path'

const SETS_DIR = join(import.meta.dirname, '..', 'data', 'sets')
const FIX = process.argv.includes('--fix')
const CONCURRENCY = 10
const DELAY_MS = 100

async function checkEmbed(videoId) {
  const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
  try {
    const res = await fetch(url)
    return res.ok
  } catch {
    return false
  }
}

async function processInBatches(items, fn, concurrency) {
  const results = []
  for (let i = 0; i < items.length; i += concurrency) {
    const batch = items.slice(i, i + concurrency)
    const batchResults = await Promise.all(batch.map(fn))
    results.push(...batchResults)
    if (i + concurrency < items.length) {
      await new Promise(r => setTimeout(r, DELAY_MS))
    }
  }
  return results
}

async function main() {
  const files = readdirSync(SETS_DIR).filter(f => f.endsWith('.json'))
  let totalChecked = 0
  let totalFailed = 0
  let totalFixed = 0

  for (const file of files) {
    const path = join(SETS_DIR, file)
    const data = JSON.parse(readFileSync(path, 'utf-8'))
    const category = data.category || file

    // Collect all songs with videoIds
    const songsWithIds = []
    for (const set of data.sets || []) {
      for (const song of set.songs || []) {
        if (song.videoId) {
          songsWithIds.push({ song, set: set.title, videoId: song.videoId })
        }
      }
    }

    if (songsWithIds.length === 0) continue

    process.stdout.write(`\n${category} (${songsWithIds.length} videos)...`)

    const results = await processInBatches(
      songsWithIds,
      async (item) => {
        const ok = await checkEmbed(item.videoId)
        process.stdout.write(ok ? '.' : 'X')
        return { ...item, embeddable: ok }
      },
      CONCURRENCY
    )

    const failed = results.filter(r => !r.embeddable)
    totalChecked += songsWithIds.length
    totalFailed += failed.length

    if (failed.length > 0) {
      console.log(`\n  ✗ ${failed.length} non-embeddable:`)
      for (const f of failed) {
        console.log(`    - ${f.song.artist} — ${f.song.title} (${f.videoId})`)
      }

      if (FIX) {
        const failedIds = new Set(failed.map(f => f.videoId))
        for (const set of data.sets) {
          for (const song of set.songs) {
            if (song.videoId && failedIds.has(song.videoId)) {
              delete song.videoId
              totalFixed++
            }
          }
        }
        writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
        console.log(`  → Removed ${failed.length} videoIds from ${file}`)
      }
    } else {
      console.log(' ✓ all embeddable')
    }
  }

  console.log(`\n${'─'.repeat(50)}`)
  console.log(`Checked: ${totalChecked}`)
  console.log(`Failed:  ${totalFailed}`)
  if (FIX) console.log(`Fixed:   ${totalFixed}`)
  if (!FIX && totalFailed > 0) {
    console.log(`\nRun with --fix to remove non-embeddable videoIds`)
  }
}

main().catch(console.error)
