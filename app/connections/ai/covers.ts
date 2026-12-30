import type { GraphNode } from '@johndimm/constellations/types'
import { artistKey } from '@/app/lib/browseCatalog'

type Page = { index: number; title: string; description?: string; extract?: string; thumbnail?: { source: string } }

const MUSIC = /\b(song|single|album|ep|soundtrack|recording|composition|track|instrumental)\b/i

/** Letters and digits only, with a space at each end, so that whole words can be looked for. */
export const plain = (t: string) => ` ${artistKey(t).replace(/['.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
/** Titles can say more: "Queen (band)", "Sympathy for the Devil (the Rolling Stones)". */
export const splitTitle = (title: string) => {
  const [, name, extra = ''] = title.match(/^(.*?)(?: \(([^()]*)\))?$/) ?? [, title]
  return { name, extra }
}

export const isPerson = (node: GraphNode) => Boolean(node.is_atomic || node.is_person)
export const isMusicWork = (node: GraphNode) => MUSIC.test(`${node.type} ${node.title} ${node.description ?? ''}`)

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Wikipedia allows an address only so many look-ups a minute. Until then it is left alone. */
let pausedUntil = 0

async function search(text: string): Promise<Page[]> {
  if (Date.now() < pausedUntil) throw new Error('Wikipedia asked us to wait')
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', origin: '*',
    maxage: '86400', smaxage: '86400', // The same question again within a day costs nothing.
    generator: 'search', gsrsearch: text, gsrlimit: '8',
    // Album covers are copyrighted, and left out unless `any` is asked for.
    prop: 'pageimages|description|extracts', pithumbsize: '330', pilicense: 'any', pilimit: '8',
    exintro: '1', explaintext: '1', exchars: '500', exlimit: '8',
  })
  const r = await fetch(`https://en.wikipedia.org/w/api.php?${params}`)
  if (r.status === 429) pausedUntil = Date.now() + Math.min(Number(r.headers.get('retry-after')) || 10, 60) * 1000
  if (!r.ok) throw new Error(`Wikipedia ${r.status}`)
  return ((await r.json()).query?.pages ?? []).sort((a: Page, b: Page) => a.index - b.index)
}

async function findCover(name: string, artist: string): Promise<{ url: string; sure: boolean } | null> {
  const pages = await search(`${name} ${artist} song OR album`)
  const fits = pages.filter(p =>
    p.thumbnail && plain(splitTitle(p.title).name) === plain(name) && MUSIC.test(p.description ?? p.extract ?? '') &&
    (!artist || plain(`${p.description} ${p.extract}`).includes(plain(artist))))
  // The page can be about another artist's version, and only mention this one.
  const own = fits.find(p => artist && plain(p.description ?? '').includes(plain(artist)))
  const best = own ?? fits[0]
  return best ? { url: best.thumbnail!.source, sure: best === own } : null
}

/** One at a time. */
let queue: Promise<unknown> = Promise.resolve()
const found = new Map<string, Promise<string | null>>()

/** The cover of a song or album. For a song we have, `ours` helps when it has no cover of its own. */
export function coverFor(name: string, artist: string, ours?: { album: string; picture: string }): Promise<string | null> {
  const key = `${plain(name)}|${plain(artist)}`
  const before = found.get(key)
  if (before) return before
  const look = async () => {
    const own = await findCover(name, artist)
    if (!ours) return own?.url ?? null
    if (own?.sure) return own.url
    const album = splitTitle(ours.album).name
    const onAlbum = album && plain(album) !== plain(name) ? await findCover(album, artist) : null
    return onAlbum?.sure ? onAlbum.url : ours.picture
  }
  const inTurn = () => {
    const turn = queue.then(look)
    queue = turn.catch(() => {}).then(() => sleep(Date.now() < pausedUntil ? 0 : 300))
    return turn
  }
  const cover = inTurn()
    .catch(async e => {
      if (ours) throw e
      // Nothing else to show, so once more after the wait. The others go ahead meanwhile.
      await sleep(pausedUntil - Date.now())
      return inTurn()
    })
    .catch(() => {
      found.delete(key) // Another time it may work.
      return ours?.picture ?? null
    })
  found.set(key, cover)
  return cover
}
