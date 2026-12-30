#!/usr/bin/env node
/**
 * Who plays on each of our songs, from what read-discogs.py found, into app/collab/players.json.
 * Run it with the same links.json that read-discogs.py used, then run build-collab.mjs.
 *
 * Usage: node scripts/pick-players.mjs matches.jsonl.gz
 */

import fs from 'fs'
import path from 'path'
import zlib from 'zlib'

const ROOT = path.join(import.meta.dirname, '..')
const HERE = path.join(ROOT, 'app/collab')
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split('\n')) {
  const m = line.match(/^(\w+)=["']?(.*?)["']?\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2]
}
const links = JSON.parse(fs.readFileSync(path.join(HERE, 'links.json'), 'utf8'))
const plain = s => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const noThe = s => plain(s).replace(/^the /, '')

// The album of each recording, which the links don't hold.
const albums = new Map()
for (const f of fs.readdirSync(path.join(ROOT, 'data/sets')).filter(f => f.endsWith('.json'))) {
  const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sets', f), 'utf8'))
  for (const set of Array.isArray(file) ? file : file.sets) for (const s of set.songs) {
    if (s.videoId && s.album && !/^(single|various)$/i.test(s.album)) albums.set(s.videoId, plain(s.album.replace(/[([].*?[)\]]/g, '')))
  }
}

/** Splits at \n only: readline also splits at the other line breaks that some titles contain. */
async function* lines(file) {
  let rest = ''
  for await (const chunk of fs.createReadStream(file).pipe(zlib.createGunzip()).setEncoding('utf8')) {
    const parts = (rest + chunk).split('\n')
    rest = parts.pop()
    yield* parts
  }
  if (rest) yield rest
}

const found = new Map()
const roles = new Map()
for await (const line of lines(process.argv[2])) {
  const m = JSON.parse(line)
  const key = `${m.song}/${m.version}`
  if (!found.has(key)) found.set(key, [])
  // "Guitar [Acoustic], Written-By" is two roles.
  m.credits = m.credits.map(([id, name, role, whole]) => ({ id, name, whole, roles: role.replace(/\[.*?\]/g, '').split(',').map(r => r.trim()).filter(Boolean) }))
  for (const c of m.credits) for (const r of c.roles) roles.set(r, (roles.get(r) ?? 0) + 1)
  delete m.formatsText
  found.get(key).push(m)
}
console.log(`${found.size} recordings found, ${roles.size} kinds of credit`)

// The language model says which kinds of credit mean that someone is heard on the record.
const ROLES = path.join(HERE, 'roles.json')
const heard = fs.existsSync(ROLES) ? JSON.parse(fs.readFileSync(ROLES, 'utf8')) : {}
const PROMPT = `These are kinds of credit on records. For each, say whether the person is heard performing on the recording:
singing, rapping, speaking, playing an instrument, scratching, conducting the performers, or simply "Performer", "Featuring", "Musician", "Band", "Orchestra", "Choir", "Soloist".
Not heard: writers, composers, arrangers, orchestrators, producers, remixers, DJ mixes, engineers, programmers, technicians, supervisors, contractors, artwork, management, film crew, and anything unclear.
Reply with JSON: {"heard": [the numbers of the kinds that are heard]}.`
const ask = [...roles.keys()].filter(r => !(r in heard))
for (let i = 0; i < ask.length; i += 480) await Promise.all([0, 1, 2, 3].map(async n => {
  const part = ask.slice(i + n * 120, i + n * 120 + 120)
  if (!part.length) return
  const r = await fetch(process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
    body: JSON.stringify({ model: 'deepseek-chat', temperature: 0, max_tokens: 3000, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: part.map((x, k) => `${k + 1}. ${x}`).join('\n') }] }),
    signal: AbortSignal.timeout(120_000),
  })
  const yes = new Set(JSON.parse((await r.json()).choices[0].message.content).heard.map(Number))
  part.forEach((x, k) => { heard[x] = yes.has(k + 1) })
}))
fs.writeFileSync(ROLES, JSON.stringify(heard, null, 0).replaceAll(',"', ',\n"') + '\n')

const NOBODY = /^(unknown|various|no artist|traditional|uncredited|unidentified)/i
/** Beyond this many people credited for a whole album, nobody can say who is on one song. */
const ALBUM_BAND = 12
const players = {}
const ids = new Map()
const count = { album: 0, year: 0, later: 0, none: 0 }

for (const [key, matches] of found) {
  const [song, version] = key.split('/').map(Number)
  const work = links.songs[song]
  const v = work.versions[version]
  const own = v.by.map(a => noThe(links.artists[a]))
  // The number Discogs gives each of our artists.
  for (const m of matches) for (const [id, name] of m.by) {
    const at = own.indexOf(noThe(name))
    if (at < 0) continue
    const tally = ids.get(v.by[at]) ?? new Map()
    ids.set(v.by[at], tally.set(id, (tally.get(id) ?? 0) + 1))
  }

  const wanted = plain(work.title)
  const album = albums.get(v.video)
  const usable = matches.flatMap(m => {
    // Another mix, or a concert, has other people on it: the whole title has to fit.
    const same = plain(m.title) === wanted
    const mix = /[([].*\b(live|remix|mix|version|edit|dub|instrumental|demo|take|cover)\b/i
    if (!same && (mix.test(m.title) || mix.test(work.title))) return []
    const whole = m.credits.filter(c => c.whole && c.roles.some(r => heard[r]))
    const credits = m.credits.filter(c => c.roles.some(r => heard[r]) && !NOBODY.test(c.name) && (!c.whole || new Set(whole.map(w => w.id)).size <= ALBUM_BAND))
    if (!credits.length) return []
    const its = plain(m.album.replace(/[([].*?[)\]]/g, ''))
    const collection = m.various || m.formats.includes('Compilation')
    const year = Number(m.year) || 0
    const tier = album && its === album ? 0 : v.year && year && Math.abs(year - v.year) <= 1 && !collection ? 1
      // A later collection says who is on the song only when it says so for that song.
      : credits.some(c => !c.whole) && (!v.year || year >= v.year - 1) && !/\blive\b/i.test(m.album) ? 2 : 9
    return tier < 9 ? [{ tier, credits: tier === 2 ? credits.filter(c => !c.whole) : credits }] : []
  })
  if (!usable.length) { count.none++; continue }
  const best = Math.min(...usable.map(u => u.tier))
  const chosen = usable.filter(u => u.tier === best)
  count[['album', 'year', 'later'][best]]++
  const people = new Map()
  for (const u of chosen) for (const c of new Map(u.credits.map(c => [c.id, c])).values()) {
    const p = people.get(c.id) ?? { name: c.name, times: 0, roles: new Set() }
    p.times++
    for (const x of u.credits) if (x.id === c.id) for (const r of x.roles) if (heard[r]) p.roles.add(r.toLowerCase())
    people.set(c.id, p)
  }
  // One release can be wrong: count those that a third of them name.
  const sure = [...people].filter(([, p]) => p.times >= chosen.length / 3)
  if (sure.length) players[`${v.by.map(a => links.artists[a]).join(' + ')}|${plain(work.title)}`] = sure.map(([id, p]) => [Number(id), p.name, [...p.roles].slice(0, 3).join(', ')])
}

const known = Object.fromEntries([...ids].map(([a, tally]) => [links.artists[a], Number([...tally].sort((x, y) => y[1] - x[1])[0][0])]))
fs.writeFileSync(path.join(HERE, 'players.json'), JSON.stringify({ ids: known, players }).replaceAll(']],"', ']],\n"') + '\n')
console.log(`${Object.keys(players).length} recordings with players (from: ${JSON.stringify(count)}), ${ids.size} artists recognised`)
