#!/usr/bin/env node
/**
 * Morning work on what people asked for in Browse:
 *   1. Sets the owner approved on /requests go into data/ (daily-resolve.sh commits and pushes them).
 *   2. Waiting requests are worked on.
 *
 * Usage: node scripts/build-requests.mjs [--requests 10]
 */

import fs from 'fs'
import path from 'path'
import { REQUESTS_KEY, kv, plain, save, workOn } from '../app/lib/requestBuilder.mjs'

const ROOT = path.join(import.meta.dirname, '..')
const DATA = process.env.SOUNDINGS_DATA_DIR || path.join(ROOT, 'data')
for (const line of fs.existsSync(path.join(ROOT, '.env.local')) ? fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split('\n') : []) {
  const m = line.match(/^(\w+)=["']?(.*?)["']?\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2]
}

const requestsFlag = process.argv.indexOf('--requests')
const MAX_REQUESTS = requestsFlag === -1 ? 10 : Number(process.argv[requestsFlag + 1])

if (!(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL)) {
  console.log('Requests: no database configured, nothing to do.')
  process.exit(0)
}

// ── Collection ──────────────────────────────────────────────────────────────

const readData = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'))
const writeData = (f, d) => fs.writeFileSync(path.join(DATA, f), JSON.stringify(d, null, 2) + '\n')
const channels = () => fs.readdirSync(path.join(DATA, 'sets')).filter(f => f.endsWith('.json')).map(f => ({ file: `sets/${f}`, ...readData(`sets/${f}`) }))

function addToCollection(request) {
  const set = { ...request.set, songs: request.set.songs.filter(s => !request.leaveOut?.includes(s.videoId)) }
  if (!set.songs.length) return
  const all = channels()
  const existing = all.find(c => c.category.toLowerCase() === request.channel.toLowerCase())
  if (existing) {
    const { file, ...data } = existing
    // Already added, if the database couldn't be told last time.
    const ids = JSON.stringify(set.songs.map(s => s.videoId))
    if (data.sets.some(s => JSON.stringify(s.songs.map(x => x.videoId)) === ids)) return
    for (let n = 2; data.sets.some(s => s.title === set.title); n++) set.title = `${request.set.title} (${n})`
    data.sets.push(set)
    writeData(file, data)
    return
  }
  const slug = plain(request.channel).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  if (!slug || all.some(c => c.slug === slug)) throw new Error(`can't make a channel called "${request.channel}"`)
  const groups = readData('channel-groups.json')
  const factory = readData('factory-channels.youtube.json')
  if (!groups[request.group]) throw new Error(`no group called "${request.group}"`)
  groups[request.group].push(request.channel)
  factory.channels.push({ ...factory.channels.find(c => c.id === 'builtin-world-classical'), id: `builtin-${slug}`, name: request.channel })
  writeData(`sets/${slug}.json`, { category: request.channel, slug, sets: [set] })
  writeData('channel-groups.json', groups)
  writeData('factory-channels.youtube.json', factory)
}

// ── This morning's work ──────────────────────────────────────────────────────────

const requests = (await kv('HVALS', REQUESTS_KEY)).map(s => JSON.parse(s)).sort((a, b) => a.t - b.t)

for (const r of requests.filter(r => r.status === 'ready' && r.decision === 'add')) {
  try {
    addToCollection(r)
    await save({ ...r, status: 'added' })
    console.log(`+ added "${r.set.title}" to ${r.channel}`)
  } catch (e) {
    console.log(`? "${r.set.title}" not added: ${e.message}`)
  }
}

const songs = channels().flatMap(c => c.sets.flatMap(s => s.songs))
const waiting = requests.filter(r => r.status === 'waiting')
// Without the keys every request would fail, and be given up after a few mornings.
const ready = process.env.DEEPSEEK_API_KEY && process.env.YOUTUBE_API_KEY
if (!ready) console.log('Requests: DEEPSEEK_API_KEY or YOUTUBE_API_KEY is missing from .env.local, so they keep waiting.')
for (const r of ready ? waiting.slice(0, MAX_REQUESTS) : []) {
  if (!(await workOn(r.id, songs, readData('channel-groups.json')))) break
}
console.log(`Requests: ${waiting.length} were waiting.`)
