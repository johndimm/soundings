/** Which songs have been heard, kept in this browser: a list of videos for each channel. */
const PREFIX = 'earprint-heard-'
const LATELY_KEY = 'earprint-lately'
/** How many of the latest songs don't come back right away when a selection starts over. */
const LATELY = 100

type Song = { videoId: string; title: string; artist: string }
type Known = Omit<Song, 'videoId'> & { videoId?: string | null }

/** What was written in this visit, for when the browser has no room to store it. */
const written = new Map<string, string[]>()

function read(key: string): string[] {
  const own = written.get(key)
  if (own) return own
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch { return [] }
}

function write(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids))
    written.delete(key)
  } catch { written.set(key, ids) }
}

export function markHeard(slug: string, videoId: string) {
  write(PREFIX + slug, [...new Set([...read(PREFIX + slug), videoId])])
  write(LATELY_KEY, [...read(LATELY_KEY).filter(id => id !== videoId), videoId].slice(-LATELY))
}

const lists = () => [...new Set([...Object.keys(localStorage), ...written.keys()])].filter(key => key.startsWith(PREFIX))

const plain = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const keys = new WeakMap<object, { song: string; tune: string }>()

/** The same song by the same artist, also when it is another video of it or the name is written another way; and the tune, whoever plays it. */
function keysOf(s: Omit<Song, 'videoId'>) {
  let k = keys.get(s)
  if (!k) {
    const tune = plain(s.title.replace(/[([].*?[)\]]/g, '')) || plain(s.title)
    // "The Kinks" and "the Kinks", "Booker T. & the M.G.'s" and "Booker T. and the MGs"
    const artist = plain(s.artist.replace(/\b(the|and)\b/gi, ' ').replace(/\b(ft|feat)\b.*/i, ''))
    k = { song: `${tune} ${artist}`, tune }
    keys.set(s, k)
  }
  return k
}

function without<T extends Song>(pool: T[], ids: Set<string>, known: Known[]): T[] {
  const heard = new Set(known.filter(s => s.videoId && ids.has(s.videoId)).map(s => keysOf(s).song))
  return pool.filter(s => !ids.has(s.videoId) && !heard.has(keysOf(s).song))
}

/** Another version of a tune heard lately waits, as long as there is something else. */
function otherTunes<T extends Song>(songs: T[], known: Known[]): T[] {
  const lately = new Set(read(LATELY_KEY))
  const tunes = new Set(known.filter(s => s.videoId && lately.has(s.videoId)).map(s => keysOf(s).tune))
  const others = songs.filter(s => !tunes.has(keysOf(s).tune))
  return others.length > 0 ? others : songs
}

/**
 * The songs of the pool that haven't been heard, in whatever channel that was. When there are none left,
 * the pool starts over, except for what was heard lately. `known` are the songs that heard ones are looked up in.
 */
export function unheard<T extends Song>(pool: T[], known: Known[]): T[] {
  const left = without(pool, new Set(lists().flatMap(read)), known)
  if (left.length > 0 || pool.length === 0) return otherTunes(left, known)
  // Only these start over: what was heard outside the pool stays heard, and so does the latest half of it,
  // or all but the one heard longest ago when there are just a few.
  const again = new Set(pool.map(s => keysOf(s).song))
  const ids = new Set([...pool, ...known.filter(s => again.has(keysOf(s).song))].flatMap(s => s.videoId ?? []))
  const rest = Math.max(Math.floor(pool.length / 2), Math.min(pool.length - 1, 4))
  const latest = read(LATELY_KEY).filter(id => ids.has(id))
  const lately = new Set(rest ? latest.slice(-rest) : [])
  for (const key of lists()) write(key, read(key).filter(id => !ids.has(id) || lately.has(id)))
  console.info('[SET] all songs heard, starting over')
  const rested = without(pool, lately, known)
  return rested.length > 0 ? rested : pool
}

/** The most songs one channel puts in the hat, so that a few big ones don't dominate the mix. */
const FROM_EACH = 20

/** Draws one song from a hat with some songs of every channel. */
export function pickFrom<T extends { channelSlug: string }>(songs: T[]): T | undefined {
  const count = new Map<string, number>()
  const hat = shuffled(songs).filter(s => {
    const n = (count.get(s.channelSlug) ?? 0) + 1
    count.set(s.channelSlug, n)
    return n <= FROM_EACH
  })
  return hat[Math.floor(Math.random() * hat.length)]
}

function shuffled<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
