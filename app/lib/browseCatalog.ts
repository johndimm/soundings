import { loadMyRequests } from '@/app/lib/musicRequests'

export const MY_SETS = 'My Sets'

export type FlatSong = {
  title: string
  artist: string
  album: string
  year: string
  note: string
  videoId?: string | null
  set: string
  channel: string
  channelSlug: string
  channelGroup: string
  /** One spelling per artist, so "the Beatles" and "The Beatles" filter as one. `artist` stays as listed. */
  artistName: string
  /** See songFacts.ts. Missing in My Sets. */
  honors?: string
  views?: string
  /** The same as a number, rounded. */
  viewCount?: number
  video?: string
  loved?: string
  moves?: string
  picture?: string
}

export const artistKey = (name: string) =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^the /, '').replace(/&/g, 'and').replace(/’/g, "'").trim()

function withArtistNames(songs: Omit<FlatSong, 'artistName'>[]): FlatSong[] {
  const spellings = new Map<string, Map<string, number>>()
  for (const { artist } of songs) {
    const name = artist.replace(/^the /, 'The ')
    const counts = spellings.get(artistKey(artist)) ?? new Map<string, number>()
    spellings.set(artistKey(artist), counts.set(name, (counts.get(name) ?? 0) + 1))
  }
  const chosen = new Map(
    [...spellings].map(([key, counts]) => [key, [...counts].sort((a, b) => b[1] - a[1])[0][0]]),
  )
  return songs.map(s => ({ ...s, artistName: chosen.get(artistKey(s.artist))! }))
}

/** Sets this person asked for that aren't in the collection (yet). They are listed like any other channel. */
async function loadMySongs(): Promise<Omit<FlatSong, 'artistName'>[]> {
  const requests = await loadMyRequests().catch(() => [])
  return requests.flatMap(({ status, set }) =>
    status === 'ready' && set
      ? set.songs.map(s => ({
          ...s,
          year: s.year ? String(s.year) : '',
          set: set.title,
          channel: MY_SETS,
          channelSlug: 'my-sets',
          channelGroup: MY_SETS,
        }))
      : [],
  )
}

let cached: FlatSong[] | null = null
let pending: Promise<FlatSong[]> | null = null

export function getCachedBrowseCatalog(): FlatSong[] | null {
  return cached
}

export function loadBrowseCatalog(): Promise<FlatSong[]> {
  pending ??= Promise.all([
    fetch('/api/browse-catalog').then(r => {
      if (!r.ok) throw new Error(`browse-catalog ${r.status}`)
      return r.json() as Promise<Omit<FlatSong, 'artistName'>[]>
    }),
    loadMySongs(),
  ])
    .then(([collection, mine]) => (cached = withArtistNames([...mine, ...collection])))
    .catch(e => {
      pending = null
      throw e
    })
  return pending
}

/** Fetches everything again, for a set that was finished after the page was opened. */
export function refreshBrowseCatalog(): Promise<FlatSong[]> {
  pending = null
  return loadBrowseCatalog()
}
