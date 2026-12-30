/** Which songs have been heard, kept in this browser: a list of videos for each channel. */
const PREFIX = 'earprint-heard-'
const LATELY_KEY = 'earprint-lately'
/** How many of the latest songs don't come back right away when a selection starts over. */
const LATELY = 100

type Song = { videoId: string; title: string; artist: string }

function read(key: string): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch { return [] }
}

function write(key: string, ids: string[]) {
  try { localStorage.setItem(key, JSON.stringify(ids)) } catch {}
}

export function markHeard(slug: string, videoId: string) {
  write(PREFIX + slug, [...new Set([...read(PREFIX + slug), videoId])])
  write(LATELY_KEY, [...read(LATELY_KEY).filter(id => id !== videoId), videoId].slice(-LATELY))
}

const lists = () => Object.keys(localStorage).filter(key => key.startsWith(PREFIX))

/** The same song by the same artist, also when it is another video of it. */
const songKey = (s: Song) =>
  `${s.title.replace(/[([].*?[)\]]/g, '')} ${s.artist}`.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

function without<T extends Song>(pool: T[], ids: Set<string>, known: Song[]): T[] {
  const keys = new Set(known.filter(s => ids.has(s.videoId)).map(songKey))
  return pool.filter(s => !ids.has(s.videoId) && !keys.has(songKey(s)))
}

/**
 * The songs of the pool that haven't been heard, in whatever channel that was. When there are none left,
 * the pool starts over, except for what was heard lately. `known` are the songs that heard ones are looked up in.
 */
export function unheard<T extends Song>(pool: T[], known: Song[]): T[] {
  const left = without(pool, new Set(lists().flatMap(read)), known)
  if (left.length > 0 || pool.length === 0) return left
  // Only these start over: what was heard outside the pool stays heard, and so does the latest half of it.
  const again = new Set(pool.map(songKey))
  const ids = new Set([...pool, ...known.filter(s => again.has(songKey(s)))].map(s => s.videoId))
  const lately = new Set(read(LATELY_KEY).filter(id => ids.has(id)).slice(-Math.floor(pool.length / 2)))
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
