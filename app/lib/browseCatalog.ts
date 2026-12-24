export type FlatSong = {
  title: string
  artist: string
  album: string
  year: string
  note: string
  videoId?: string | null
  set: string
  channel: string
  channelGroup: string
}

let cached: FlatSong[] | null = null
let pending: Promise<FlatSong[]> | null = null

export function getCachedBrowseCatalog(): FlatSong[] | null {
  return cached
}

export function loadBrowseCatalog(): Promise<FlatSong[]> {
  pending ??= fetch('/api/browse-catalog')
    .then(r => {
      if (!r.ok) throw new Error(`browse-catalog ${r.status}`)
      return r.json()
    })
    .then((data: FlatSong[]) => (cached = data))
    .catch(e => {
      pending = null
      throw e
    })
  return pending
}
