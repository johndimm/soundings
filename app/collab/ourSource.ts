import type { GraphLink, GraphNode } from '@johndimm/constellations/types'
import type { T } from '@/app/lib/lang'
import data from './links.json'
import type { GraphSource } from './source'

/** One recording: whose it is, by number, its video and year, and who else is heard on it, with what they play. */
export type Version = { by: number[]; video: string; year: number; with: [number, string][] }
type Song = { title: string; versions: Version[] }

const artists = data.artists as string[]
const photos = data.photos as string[]
const songs = data.songs as unknown as Song[]
const everyone = (v: Version) => [...v.by, ...v.with.map(([a]) => a)]

export const plain = (s: string) =>
  s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

const songsOf: number[][] = artists.map(() => [])
songs.forEach((song, i) => { for (const a of new Set(song.versions.flatMap(everyone))) songsOf[a].push(i) })

export const names = (by: number[]) => by.map(a => artists[a]).join(', ')
export const players = (v: Version) => v.with.map(([a, role]) => `${artists[a]} (${role.split(', ')[0]})`).join(', ')
/** The first song an artist's own recording is in, for a picture when there is no photo. */
const ownVideo = (a: number) => {
  for (const s of songsOf[a]) for (const v of songs[s].versions) if (v.by[0] === a && v.video) return v.video
}
const artistId = (a: number) => `artist-${a}`
const songId = (s: number) => `song-${s}`
const read = (id: string) => ({ kind: id.split('-')[0], n: Number(id.split('-')[1]) })

/** What the card says about a node. */
export function about(id: string) {
  const { kind, n } = read(id)
  return kind === 'artist' ? { name: artists[n], photo: photos[n] } : { versions: songs[n].versions }
}

/** A recording of a song: whose it is, and who else among those shown is heard on it, with what they play. */
export type Recording = { by: { id: string; name: string }[]; with: { id: string; name: string; part: string }[]; year: number }

/** Credits that don't say what someone did. */
const VAGUE = ['performer', 'musician', 'featuring', 'instruments']

/** The recordings of a song that connect these artists to it, oldest first. */
export function recordingsOf(song: string, shown: Set<string>): Recording[] {
  const person = (a: number) => ({ id: artistId(a), name: artists[a] })
  const all = songs[read(song).n].versions
    .filter(v => everyone(v).some(a => shown.has(artistId(a))))
    .map(v => ({
      by: v.by.map(person),
      with: v.with.filter(([a]) => shown.has(artistId(a))).map(([a, role]) => ({ ...person(a), part: role.split(', ').find(p => !VAGUE.includes(p)) ?? '' })),
      year: v.year,
    }))
    .sort((a, b) => (a.year || 9999) - (b.year || 9999))
  // Made again by the same people: once is enough.
  const key = (r: Recording) => [...r.by, ...r.with].map(p => p.id).join()
  return all.filter((r, i) => all.findIndex(x => key(x) === key(r)) === i)
}

/** Whether a song has several artists, or an artist shares any song with others. */
export function leadsOn(id: string, covers: boolean): boolean {
  const { kind, n } = read(id)
  if (kind === 'song') return new Set(songs[n].versions.flatMap(everyone)).size > 1
  return songsOf[n].some(s => songs[s].versions.some(v => (covers || everyone(v).includes(n)) && everyone(v).some(b => b !== n)))
}

export function findSong(videoId: string | null, title: string, artist: string): string | null {
  const byVideo = videoId ? songs.findIndex(s => s.versions.some(v => v.video === videoId)) : -1
  if (byVideo >= 0) return songId(byVideo)
  // The same song can have another video in another set.
  const [t, a] = [plain(title), plain(artist)]
  const byName = songs.findIndex(s => plain(s.title) === t && s.versions.some(v => a.includes(plain(artists[v.by[0]]))))
  if (byName >= 0) return songId(byName)
  // "Maria Callas & Victor de Sabata" are two artists here: whoever is named first.
  const named = artists.map((name, i) => ({ i, name: plain(name), at: ` ${a} `.indexOf(` ${plain(name)} `) })).filter(x => x.name && x.at >= 0)
  named.sort((x, y) => x.at - y.at || y.name.length - x.name.length)
  return named.length ? artistId(named[0].i) : null
}

function node(id: string): GraphNode | null {
  const { kind, n } = read(id)
  if (kind === 'artist') {
    if (!artists[n]) return null
    const video = photos[n] ? undefined : ownVideo(n)
    return {
      id, title: artists[n], type: 'Person', is_atomic: true, is_person: true,
      // Without a picture the circle is gray, not bright orange.
      imageChecked: true,
      imageUrl: photos[n] ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(photos[n])}?width=250`
        : video ? `https://i.ytimg.com/vi/${video}/mqdefault.jpg` : null,
    }
  }
  const song = songs[n]
  if (!song) return null
  const years = song.versions.map(v => v.year).filter(Boolean)
  const video = song.versions.find(v => v.video)?.video
  return {
    id, title: song.title, type: 'Song', is_atomic: false,
    year: years.length ? Math.min(...years) : undefined,
    imageUrl: video ? `https://i.ytimg.com/vi/${video}/mqdefault.jpg` : null,
  }
}

/** Our own collection. With `covers`, a song also connects those who recorded it separately. */
export function ourSource(covers: boolean, t: T): GraphSource {
  const versionsFor = (s: number, a: number | null) =>
    songs[s].versions.filter(v => covers || a === null || everyone(v).includes(a))
  const partners = (s: number, a: number) => new Set(versionsFor(s, a).flatMap(everyone).filter(b => b !== a))

  const linkFor = (s: number, versions: Version[], a: number): GraphLink | null => {
    const v = versions.find(v => v.by.includes(a)) ?? versions.find(v => everyone(v).includes(a))
    if (!v) return null
    const others = v.by.filter(b => b !== a)
    const played = v.with.find(([b]) => b === a)?.[1]
    const what = played ? t('{part} on {song} by {artist}', { part: played, song: songs[s].title, artist: names(v.by) }) : `${t('recorded {song}', { song: songs[s].title })}${others.length ? ` ${t('with')} ${names(others)}` : ''}`
    return { id: `${artistId(a)}~${songId(s)}`, source: artistId(a), target: songId(s), label: `${artists[a]}${played ? ':' : ''} ${what}${v.year ? ` (${v.year})` : ''}` }
  }

  return {
    node,
    search(text) {
      const wanted = plain(text).replace(/^the (?=.)/, '')
      if (!wanted) return []
      const rank = (name: string) => {
        const p = plain(name).replace(/^the /, '')
        return p === wanted ? 0 : p.startsWith(wanted) ? 1 : ` ${p}`.includes(` ${wanted}`) ? 2 : 9
      }
      const people = artists.map((title, i) => ({ id: artistId(i), title, detail: `${songsOf[i].length} ${t(songsOf[i].length === 1 ? 'song' : 'songs')}`, r: rank(title), size: songsOf[i].length }))
      const works = songs.map((s, i) => ({ id: songId(i), title: s.title, detail: names([...new Set(s.versions.flatMap(v => v.by))]), r: rank(s.title) + 0.5, size: s.versions.length }))
      return [...people, ...works].filter(x => x.r < 9).sort((a, b) => a.r - b.r || b.size - a.size).slice(0, 8)
    },
    async expand(id, known, limit) {
      const { kind, n } = read(id)
      let chosen: number[]
      let more = 0
      if (kind === 'song') chosen = [n]
      else {
        const linking = songsOf[n].filter(s => partners(s, n).size > 0 && !known.has(songId(s)))
        // Their own recordings before those they only played on.
        const theirs = (s: number) => songs[s].versions.some(v => v.by.includes(n))
        linking.sort((a, b) => Number(theirs(b)) - Number(theirs(a)))
        // One song for each new person first, then the others.
        const met = new Set<number>()
        const [first, rest]: [number[], number[]] = [[], []]
        for (const s of linking) {
          const fresh = [...partners(s, n)].some(b => !met.has(b))
          ;(fresh ? first : rest).push(s)
          for (const b of partners(s, n)) met.add(b)
        }
        // Nobody to lead to: some of their own songs.
        const own = songsOf[n].some(s => partners(s, n).size > 0) ? [] : songsOf[n].filter(s => !known.has(songId(s)))
        const all = [...first, ...rest, ...own]
        chosen = all.slice(0, limit)
        more = all.length - chosen.length
      }
      const links = chosen.flatMap(s => {
        // Without covers, only the recordings by people already here.
        const here = songs[s].versions.filter(v => everyone(v).some(a => known.has(artistId(a))))
        const versions = kind === 'artist' ? versionsFor(s, n) : covers || !here.length ? songs[s].versions : here
        const own = new Set(versions.flatMap(v => v.by))
        // Those found most often lead furthest.
        const heard = [...new Set(versions.flatMap(everyone))].filter(a => !own.has(a) && a !== n).sort((a, b) => songsOf[b].length - songsOf[a].length)
        const shown = kind === 'song'
          ? [...own, ...heard].filter((a, i) => i < limit || known.has(artistId(a)))
          : [...new Set([n, ...own, ...heard])].filter(a => a === n || known.has(artistId(a)))
        return shown.flatMap(a => linkFor(s, versions, a) ?? [])
      })
      // Songs already shown that turn out to have them too.
      if (kind === 'artist') {
        for (const s of songsOf[n]) if (known.has(songId(s))) links.push(...[linkFor(s, versionsFor(s, n), n)].flatMap(l => l ?? []))
      }
      const ids = new Set([...chosen.map(songId), ...links.map(l => String(l.source))])
      return { nodes: [...ids].flatMap(i => node(i) ?? []), links, more }
    },
  }
}
