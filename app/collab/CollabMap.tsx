'use client'

import Link from 'next/link'
import { askPage, useAsked } from '@/app/lib/ask'
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { easeSinInOut, select as pick, zoom, zoomIdentity, zoomTransform, type ZoomTransform } from 'd3'
import type { GraphLink, GraphNode } from '@johndimm/constellations/types'
// The package draws whatever it is given, but doesn't offer its drawing separately yet.
import Graph from '@/node_modules/@johndimm/constellations/components/Graph'
import { artistKey, loadBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'
import { readNowPlayingSnapshot } from '@/app/lib/nowPlayingBridge'
import { useT } from '@/app/components/Language'
import { arrange, sizeOf, type Point } from './arrange'
import { about, findSong, leadsOn, names, ourSource, players, recordingsOf } from './ourSource'

/** Songs added by one click, each with a few of its people: more would be hard to read. A song's menu shows them all. */
const AT_ONCE = 6
const FEW = 3
/** Opening the leaves: songs for each artist, and how many leaves at a time. */
const PER_LEAF = 2
const LEAVES = 30
/** Milliseconds between one song and the next, before its people leave it, and for each to glide to its place. */
const NEXT = 380
const FOLLOW = 300
const GLIDE = 1100

const MENU_ITEM = 'flex min-h-[40px] w-full items-center gap-2 px-3 text-left hover:bg-slate-700 focus-visible:bg-slate-700'

const START = 'Ella Fitzgerald'

function playingNow(): string | null {
  const { track = '', artist = '' } = readNowPlayingSnapshot() ?? {}
  return findSong(localStorage.getItem('earprint-now-playing-id'), track, artist)
}

/** The drawing lets go of a node now and then by clearing these, and its lines would then fling it away: so it keeps them. */
const kept = new WeakSet<GraphNode>()
function keep(node: GraphNode) {
  if (kept.has(node)) return
  kept.add(node)
  for (const key of ['fx', 'fy'] as const) {
    let value = node[key]
    Object.defineProperty(node, key, { get: () => value, set: (to: number | null) => { value = to ?? value }, enumerable: true, configurable: true })
  }
}

function viewer(svg: SVGSVGElement) {
  const inner = pick(svg).select<SVGGElement>('g')
  return zoom<SVGSVGElement, unknown>().on('zoom', e => { inner.attr('transform', e.transform) })
}
function moveTo(svg: SVGSVGElement, to: ZoomTransform) {
  pick(svg).call(viewer(svg).transform, to)
}

/** Those that haven't set off yet aren't seen, nor are their lines. */
function hide(box: Element | null, waiting: Set<string>) {
  if (!box) return
  pick(box).selectAll<SVGGElement, GraphNode>('.node').style('visibility', d => (waiting.has(String(d.id)) ? 'hidden' : null))
  pick(box).selectAll<SVGPathElement, GraphLink>('.link, .link-hit')
    .style('visibility', d => (waiting.has(endOf(d.source)) || waiting.has(endOf(d.target)) ? 'hidden' : null))
}

/** Marks those that are being opened. */
function busy(nodes: GraphNode[], ids: string[]): GraphNode[] {
  for (const n of nodes) n.isLoading = ids.includes(String(n.id))
  return [...nodes]
}

type Shown = { nodes: GraphNode[]; links: GraphLink[] }
const endOf = (end: GraphLink['source']) => String(typeof end === 'object' ? end.id : end)

/** The graph as it was left, for coming back to this page. `used` tells whether the user did anything with it. */
let saved: { used: boolean; view: { size: string; to: ZoomTransform } | null; shown: Shown; places: Map<string, Point>; centerId: string; covers: boolean; selected: GraphNode | null; more: number; listed: boolean } | null = null

export default function CollabMap() {
  // The player's button asks for its song; the menu goes back to the graph as it was.
  const params = useAsked('/connections')
  const [restored] = useState(() => {
    const now = playingNow()
    return saved && (saved.centerId === now || (params.get('now') !== '1' && (saved.used || !now))) ? saved : null
  })
  /** Until the user does something with it, the graph follows the song that is playing. */
  const used = useRef(restored?.used ?? false)
  const [covers, setCovers] = useState(restored?.covers ?? true)
  const [packed, setPacked] = useState(() => localStorage.getItem('collab-compact') === '1')
  const packedNow = useRef(packed)
  /** The artist or song it all started from. Opens on the song that is playing. */
  const t = useT()
  const [centerId, setCenterId] = useState(() => restored?.centerId ?? playingNow() ?? ourSource(true, t).search(START)[0].id)
  const source = useMemo(() => ourSource(covers, t), [covers, t])
  const [shown, setShown] = useState<Shown>(restored?.shown ?? { nodes: [], links: [] })
  /** The graph as it is now, for look-ups that finish later. */
  const latest = useRef<Shown>(restored?.shown ?? { nodes: [], links: [] })
  const [selected, setSelected] = useState<GraphNode | null>(restored?.selected ?? null)
  const [more, setMore] = useState(restored?.more ?? 0)
  /** The one whose connections are lit up while the rest is dimmed. */
  const [litId, setLitId] = useState<string | null>(null)
  const [menu, setMenu] = useState<Point | null>(null)
  /** The panel stays closed once the user has closed it, until they pick something. */
  const [listed, setListed] = useState(restored?.listed ?? true)
  const [draft, setDraft] = useState('')
  const [playing, setPlaying] = useState(playingNow)
  const [playingVideo, setPlayingVideo] = useState(() => localStorage.getItem('earprint-now-playing-id'))
  const [catalog, setCatalog] = useState<FlatSong[]>([])
  const [size, setSize] = useState({ width: 0, height: 0 })
  const box = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  /** How far the user had zoomed and moved. It only holds for a window of the same size. */
  const view = useRef(restored?.view ?? null)

  /** Where each one belongs, and those still on their way there. */
  const places = useRef(restored?.places ?? new Map<string, Point>())
  const moves = useRef(new Map<string, { from: Point; start: number; with?: string }>())
  const frame = useRef(0)
  const hidden = useRef(-1)
  /** Holds everything in its place. The drawing would otherwise push things around by itself. */
  const hold = useCallback(() => {
    const step = () => {
      cancelAnimationFrame(frame.current)
      const now = performance.now()
      const nodes = new Map(latest.current.nodes.map(n => [String(n.id), n]))
      const waiting = new Set<string>()
      for (const [id, n] of nodes) {
        const to = places.current.get(id)
        if (!to) continue
        const move = moves.current.get(id)
        const t = move ? Math.min(1, Math.max(0, (now - move.start) / GLIDE)) : 1
        // Until it leaves, it goes along with what it grows out of.
        const ride = move?.with && now < move.start ? nodes.get(move.with) : undefined
        if (ride) waiting.add(id)
        if (move && ride) move.from = { x: ride.fx ?? ride.x ?? 0, y: ride.fy ?? ride.y ?? 0 }
        const e = easeSinInOut(t)
        n.fx = move ? move.from.x + (to.x - move.from.x) * e : to.x
        n.fy = move ? move.from.y + (to.y - move.from.y) * e : to.y
        if (t === 1) moves.current.delete(id)
      }
      if (waiting.size !== hidden.current) {
        hidden.current = waiting.size
        hide(box.current, waiting)
      }
      if (moves.current.size) frame.current = requestAnimationFrame(step)
    }
    step()
  }, [])
  useEffect(() => {
    hidden.current = -1
    hold()
  }, [hold, shown, size, packed])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  /** Zooms once, so that all the places fit. */
  const fit = useCallback((ms: number) => {
    const svg = box.current?.querySelector<SVGSVGElement>('svg.cursor-move')
    const all = [...places.current.values()]
    if (!svg || !all.length) return
    const [w, h] = [box.current!.clientWidth, box.current!.clientHeight]
    const [xs, ys] = [all.map(p => p.x), all.map(p => p.y)]
    const [x0, x1, y0, y1] = [Math.min(...xs) - 60, Math.max(...xs) + 60, Math.min(...ys) - 60, Math.max(...ys) + 80]
    const k = Math.min(packedNow.current ? 2 : 1.3, w / (x1 - x0), h / (y1 - y0))
    const to = zoomIdentity.translate(w / 2, h / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2)
    if (!ms) return void moveTo(svg, to)
    pick(svg).transition().duration(ms).ease(easeSinInOut).call(viewer(svg).transform, to)
  }, [])
  useEffect(() => {
    if (!size.width) return
    if (ready) {
      const timer = setTimeout(() => fit(400), 50)
      return () => clearTimeout(timer)
    }
    // At first it is all put in place before it is seen.
    let frame = requestAnimationFrame(() => {
      const svg = box.current?.querySelector<SVGSVGElement>('svg.cursor-move')
      const { size: before, to } = view.current ?? {}
      if (svg && to && before === `${size.width}x${size.height}`) moveTo(svg, to)
      else fit(0)
      frame = requestAnimationFrame(() => setReady(true))
    })
    return () => cancelAnimationFrame(frame)
    // Becoming ready is no reason to fit again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, fit])

  const update = useCallback((next: Shown) => {
    next.nodes.forEach(keep)
    latest.current = next
    setShown(next)
  }, [])

  /** The arranging takes half a second, so it is done in the background. */
  const worker = useRef<{ port: Worker; key: number; waiting: Map<number, (places: Map<string, Point>) => void> } | null>(null)
  useEffect(() => {
    const port = new Worker(new URL('./arrange.worker.ts', import.meta.url))
    const waiting = new Map<number, (places: Map<string, Point>) => void>()
    port.onmessage = (e: MessageEvent<{ key: number; places: Map<string, Point> }>) => {
      waiting.get(e.data.key)?.(e.data.places)
      waiting.delete(e.data.key)
    }
    worker.current = { port, key: 0, waiting }
    return () => port.terminate()
  }, [])
  const arranged = useCallback((...ask: Parameters<typeof arrange>) => new Promise<Map<string, Point>>(done => {
    const w = worker.current
    if (!w) return
    w.waiting.set(++w.key, done)
    w.port.postMessage({ key: w.key, ask })
  }), [])

  const shape = () => Math.max(0.6, Math.min(1.6, box.current!.clientWidth / box.current!.clientHeight))
  /** After something was dragged: the others make room for it, and it comes back within reach of what it belongs to. */
  const settling = useRef(0)
  const resettle = useCallback(async () => {
    const mine = ++settling.current
    const { nodes, links } = latest.current
    const at = new Map(nodes.map(n => [String(n.id), { x: n.x ?? 0, y: n.y ?? 0 }]))
    // Meanwhile everything stays where it is now.
    for (const [id, p] of at) if (!moves.current.has(id)) places.current.set(id, p)
    hold()
    const goal = await arranged([...at.keys()], nodes.map(n => sizeOf(n, packedNow.current)), links.map(l => [endOf(l.source), endOf(l.target)]), at, new Map(), shape(), true, packedNow.current)
    if (settling.current !== mine) return
    const now = performance.now()
    for (const n of latest.current.nodes) {
      const [id, to] = [String(n.id), goal.get(String(n.id))]
      if (!to) continue
      moves.current.set(id, { from: { x: n.x ?? 0, y: n.y ?? 0 }, start: now })
      places.current.set(id, to)
    }
    hold()
    fit(GLIDE)
  }, [hold, fit, arranged])
  useEffect(() => {
    let down: Point | null = null
    const press = (e: PointerEvent) => {
      const node = box.current?.contains(e.target as Node) && (pick(e.target as Element).datum() as GraphNode | undefined)?.title
      down = node ? { x: e.clientX, y: e.clientY } : null
    }
    const release = (e: PointerEvent) => {
      if (!down) return
      const dragged = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8
      down = null
      if (dragged) void resettle()
    }
    // Pictures that pass under the mouse aren't pointed at, and each would have everything drawn again.
    const passing = (e: Event) => { if (moves.current.size) e.stopPropagation() }
    const area = box.current
    area?.addEventListener('mouseover', passing, true)
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('pointerup', release, true)
    window.addEventListener('pointercancel', release, true)
    return () => {
      area?.removeEventListener('mouseover', passing, true)
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
    }
  }, [resettle])

  /** The latest click: an earlier one stops adding. */
  const turn = useRef(0)
  /** The dashed circle that turns around those being opened. */
  const opening = useCallback((ids: string[]) => {
    const { nodes, links } = latest.current
    update({ nodes: busy(nodes, ids), links })
  }, [update])
  /** Opens one artist or song, or a little of each of several leaves. */
  const expand = useCallback(async (what: string | string[], start = false) => {
    const leaves = Array.isArray(what) ? what : null
    const id = leaves ? leaves[0] : (what as string)
    if (!start) used.current = true
    const mine = ++turn.current
    setLitId(null)
    setMenu(null)
    opening(leaves ?? [id])
    const wait = (ms: number) => new Promise(done => setTimeout(done, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms))
    // Everything that will be added, before any of it is.
    const known = new Set(latest.current.nodes.map(n => String(n.id)))
    const root = source.node(id)
    const first = leaves ? null : await source.expand(id, known, root?.is_person || start ? AT_ONCE : Infinity)
    const steps: { piece: Shown; pause: number }[] = []
    const parent = new Map<string, string>()
    /** What isn't known yet of a piece, with its links to everything that is. */
    const news = (from: string, piece: Shown): Shown => {
      const nodes = piece.nodes.filter(n => !known.has(String(n.id)))
      for (const n of nodes) {
        known.add(String(n.id))
        parent.set(String(n.id), from)
      }
      return { nodes, links: piece.links.filter(l => known.has(String(l.source)) && known.has(String(l.target))) }
    }
    const addSongs = async (artist: string, piece: Shown, people: number) => {
      const songs = piece.nodes.filter(n => !n.is_person && !known.has(String(n.id)))
      // Links to songs that are here already.
      steps.push({ piece: news(artist, { nodes: [], links: piece.links }), pause: 0 })
      for (const song of songs) {
        const one = news(artist, { nodes: [song], links: piece.links })
        const theirs = people ? news(String(song.id), await source.expand(String(song.id), known, people)) : { nodes: [], links: [] }
        // The people come first, so that they are drawn behind the song until they leave it.
        steps.push({ piece: { nodes: [...theirs.nodes, ...one.nodes], links: [...one.links, ...theirs.links] }, pause: people ? NEXT : NEXT / 3 })
      }
    }
    if (!first) {
      for (const leaf of leaves!) {
        if (source.node(leaf)?.is_person) await addSongs(leaf, await source.expand(leaf, known, PER_LEAF), 0)
        else steps.push({ piece: news(leaf, await source.expand(leaf, known, FEW)), pause: NEXT / 3 })
      }
      // However many there are, it's done in a few seconds.
      for (const s of steps) s.pause = Math.min(s.pause, 2500 / steps.length)
    } else if (root?.is_person) await addSongs(id, first, FEW)
    else {
      steps.push({ piece: news(id, first), pause: start ? NEXT : 0 })
      // A new graph also shows where the people on the song lead: far if there is only one, otherwise a little for each.
      const people = start ? first.nodes.filter(n => n.is_person).map(n => String(n.id)) : []
      if (people.length === 1) await addSongs(people[0], await source.expand(people[0], known, AT_ONCE), FEW)
      else for (const p of people.slice(0, 5)) await addSongs(p, await source.expand(p, known, 2), 0)
    }
    if (turn.current !== mine) return
    if (first) setMore(first.more)

    const links = new Map(latest.current.links.map(l => [l.id, [endOf(l.source), endOf(l.target)] as [string, string]]))
    for (const s of steps) for (const l of s.piece.links) links.set(l.id, [String(l.source), String(l.target)])
    const here = new Set(latest.current.nodes.map(n => String(n.id)))
    for (const key of places.current.keys()) if (!here.has(key)) places.current.delete(key)
    settling.current++
    const goal = await arranged([...known], [...known].map(k => sizeOf(source.node(k)!, packedNow.current)), [...links.values()], places.current, parent, shape(), false, packedNow.current)
    if (turn.current !== mine) return
    // Nothing moves until it has all been drawn, or the first steps would be missed.
    const later = new Map<string, number>()
    for (const n of latest.current.nodes) {
      later.set(String(n.id), 0)
      moves.current.set(String(n.id), { from: { x: n.x ?? 0, y: n.y ?? 0 }, start: Infinity })
    }
    places.current = goal
    // Everything is drawn at once, which happens only once, but sets off one song after the other.
    const { nodes, links: before } = latest.current
    const [allNodes, allLinks] = [[...nodes], new Map(before.map(l => [l.id, l]))]
    let at = 0
    for (const { piece, pause } of steps) {
      for (const n of piece.nodes) {
        const from = parent.get(String(n.id))!
        const start = piece.nodes.some(s => s.id === from) ? at + FOLLOW : at
        const origin = allNodes.find(o => o.id === from) ?? nodes.find(o => o.id === id)
        n.x = origin?.x ?? 0
        n.y = origin?.y ?? 0
        later.set(String(n.id), start)
        moves.current.set(String(n.id), { from: { x: n.x, y: n.y }, start: Infinity, with: from })
      }
      allNodes.push(...piece.nodes)
      for (const l of piece.links) if (!allLinks.has(l.id)) allLinks.set(l.id, l)
      if (piece.nodes.length) at += pause
    }
    update({ nodes: allNodes, links: [...allLinks.values()] })
    await wait(60)
    await new Promise(requestAnimationFrame)
    if (turn.current !== mine) return
    const now = performance.now()
    for (const [id, start] of later) {
      const move = moves.current.get(id)
      if (move) move.start = now + start
    }
    fit(1500)
    await wait(at + FOLLOW + GLIDE)
    if (turn.current === mine) opening([])
  }, [source, update, fit, arranged, opening])

  /** A click lights up its connections and offers what can be done with it; it doesn't change the graph. */
  const select = useCallback(async (node: GraphNode | null, event?: MouseEvent) => {
    if (node) {
      used.current = true
      setListed(true)
    }
    setSelected(node)
    setLitId(node && String(node.id))
    setMenu(node && event ? { x: event.clientX, y: event.clientY } : null)
    setMore(0)
    if (!node) return
    const known = new Set(latest.current.nodes.map(n => String(n.id)))
    const rest = await source.expand(String(node.id), known, node.is_person ? 0 : Infinity)
    setMore(node.is_person ? rest.more : rest.nodes.filter(n => !known.has(String(n.id))).length)
  }, [source])
  /** The leaves, joined to only one other, that have more to show. */
  const [leaves, setLeaves] = useState<string[]>([])
  useEffect(() => {
    let current = true
    const joined = new Map<string, number>()
    for (const l of shown.links) for (const end of [endOf(l.source), endOf(l.target)]) joined.set(end, (joined.get(end) ?? 0) + 1)
    const known = new Set(shown.nodes.map(n => String(n.id)))
    void Promise.all(shown.nodes.filter(n => joined.get(String(n.id)) === 1).map(async n => {
      const piece = await source.expand(String(n.id), known, 1)
      return piece.nodes.some(m => !known.has(String(m.id))) ? [String(n.id)] : []
    })).then(found => { if (current) setLeaves(found.flat()) })
    return () => { current = false }
  }, [shown, source])
  const lit = useMemo(() => {
    if (!litId) return undefined
    return new Set(shown.links.flatMap(l => (endOf(l.source) === litId ? [endOf(l.target)] : endOf(l.target) === litId ? [endOf(l.source)] : [])))
  }, [litId, shown])
  useEffect(() => {
    if (!menu) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('[data-menu]')) setMenu(null)
    }
    window.addEventListener('keydown', close)
    window.addEventListener('pointerdown', close, true)
    return () => {
      window.removeEventListener('keydown', close)
      window.removeEventListener('pointerdown', close, true)
    }
  }, [menu])

  /** Starts afresh from one artist or song. */
  const show = useCallback((id: string) => {
    const node = source.node(id)
    if (!node || !box.current) return
    node.x = 0
    node.y = 0
    places.current = new Map([[id, { x: 0, y: 0 }]])
    moves.current.clear()
    update({ nodes: [node], links: [] })
    setSelected(node)
    void expand(id, true)
  }, [source, update, expand])

  // Just before the drawing goes, or there would be nothing left to read it from.
  useLayoutEffect(() => {
    const area = box.current
    if (!ready || !area) return
    return () => {
      const svg = area.querySelector<SVGSVGElement>('svg.cursor-move')
      if (svg) view.current = { size: `${size.width}x${size.height}`, to: zoomTransform(svg) }
    }
  }, [ready, size])
  const asLeft = useRef(!!restored)
  const leaving = useRef({ centerId, covers, selected, more, listed })
  useEffect(() => { leaving.current = { centerId, covers, selected, more, listed } }, [centerId, covers, selected, more, listed])
  useEffect(() => () => {
    turn.current++
    const { nodes, links } = latest.current
    if (nodes.length > 1) saved = { used: used.current, view: view.current, shown: { nodes: busy(nodes, []), links }, places: places.current, ...leaving.current }
  }, [])
  // The circle around the one being opened has to stay in front of the songs that leave it.
  useEffect(() => {
    if (box.current) pick(box.current).selectAll<SVGGElement, GraphNode>('.node').filter(d => !!d.isLoading).raise()
  }, [shown])

  // Counting covers or not starts again from the same place.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!asLeft.current) show(centerId)
      asLeft.current = false
    })
    return () => cancelAnimationFrame(frame)
  }, [show, centerId])
  const go = (id: string) => {
    used.current = id !== playing
    if (id === centerId) show(id)
    else setCenterId(id)
    setDraft('')
  }

  useEffect(() => {
    const onSong = () => {
      const now = playingNow()
      setPlaying(now)
      if (now && !used.current) setCenterId(now)
      setPlayingVideo(localStorage.getItem('earprint-now-playing-id'))
    }
    window.addEventListener('soundings-now-playing', onSong)
    loadBrowseCatalog().then(songs => setCatalog(songs.filter(s => s.videoId))).catch(() => {})
    const observer = new ResizeObserver(([e]) => setSize({ width: e.contentRect.width, height: e.contentRect.height }))
    observer.observe(box.current!)
    return () => {
      window.removeEventListener('soundings-now-playing', onSong)
      observer.disconnect()
    }
  }, [])

  const play = (video: string) => {
    const song = catalog.find(s => s.videoId === video)
    if (!song) return
    const { videoId, title, artist, album, note, channel } = song
    window.dispatchEvent(new CustomEvent('earprint-browse-play', {
      detail: { playlist: [{ videoId, title, artist, album, note, channel }], startIndex: 0 },
    }))
  }

  const found = draft.trim() ? source.search(draft) : []
  const details = selected && about(String(selected.id))
  /** The selected artist or song leads to other artists. */
  const moreLabel = selected?.is_person
    ? more === 1 ? t('Show 1 more song') : t('Show more songs ({n} left)', { n: more })
    : more === 1 ? t('Show 1 more person on it') : t('Show everyone on it ({n} more)', { n: more })
  /** The graph in words: its songs, each with the people it connects. */
  const inWords = useMemo(() => {
    const byId = new Map(shown.nodes.map(n => [String(n.id), n]))
    const on = new Map<string, GraphNode[]>()
    for (const l of shown.links) {
      const person = byId.get(endOf(l.source))
      if (person) on.set(endOf(l.target), [...(on.get(endOf(l.target)) ?? []), person])
    }
    return shown.nodes.filter(n => !n.is_person).map(song => ({ song, people: on.get(String(song.id)) ?? [] }))
      .sort((a, b) => a.song.title.localeCompare(b.song.title))
  }, [shown])
  const listing = inWords.filter(s => !selected || s.people.some(p => p.id === selected.id))
  const itsLeaves = selected ? leaves.filter(l => shown.links.some(({ source: a, target: b }) => {
    const ends = [endOf(a), endOf(b)]
    return ends.includes(l) && ends.includes(String(selected.id)) && l !== String(selected.id)
  })) : []
  const linked = !!selected && leadsOn(String(selected.id), covers)
  const inBrowse = details && 'name' in details ? catalog.find(s => artistKey(s.artist) === artistKey(details.name!))?.artistName : undefined
  const playingTitle = playing && playing !== centerId ? source.node(playing)?.title : null

  return (
    <div className="flex h-full flex-col">
      <form
        onSubmit={e => {
          e.preventDefault()
          if (found[0]) go(found[0].id)
        }}
        className="relative z-20 flex flex-wrap items-center gap-[8px] border-b border-slate-700 bg-slate-900 px-[12px] py-[6px] text-sm"
      >
        <input
          type="search"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder={t('Find an artist or song in the collection')}
          aria-label={t('Find an artist or song in the collection')}
          className="min-h-[36px] min-w-[130px]! flex-1 rounded-lg border border-slate-600 bg-slate-800 px-3 text-white placeholder:text-slate-400 sm:max-w-[360px]"
        />
        <label className="flex min-h-[36px] items-center gap-2 text-slate-200" title={t('Also connect artists who recorded the same song separately')}>
          <input type="checkbox" checked={covers} onChange={e => setCovers(e.target.checked)} className="size-4 accent-indigo-500" />
          {t('Cover versions')}
        </label>
        <label className="flex min-h-[36px] items-center gap-2 text-slate-200" title={t('Pack everything closely together')}>
          <input
            type="checkbox"
            checked={packed}
            onChange={e => {
              packedNow.current = e.target.checked
              setPacked(e.target.checked)
              localStorage.setItem('collab-compact', e.target.checked ? '1' : '0')
              void resettle()
            }}
            className="size-4 accent-indigo-500"
          />
          {t('Compact')}
        </label>
        <button
          type="button"
          disabled={!leaves.length}
          onClick={() => {
            void select(null)
            void expand(leaves.slice(0, LEAVES))
          }}
          title={t('Open every artist and song at the edge of the graph')}
          className="min-h-[36px] rounded-lg border border-slate-500 px-3 text-slate-100 enabled:hover:bg-slate-800 disabled:opacity-50"
        >
          {t('Expand leaf nodes')}
        </button>
        {playing && playingTitle && (
          <button
            type="button"
            onClick={() => go(playing)}
            title={t('Show the connections of the song that is playing')}
            className="min-h-[36px] min-w-0 max-w-full truncate rounded-lg border border-emerald-400 px-3 text-emerald-300 hover:bg-slate-800 max-sm:flex-1"
          >
            ♪ {t('Show')} {playingTitle}
          </button>
        )}
        {draft.trim() && (
          <ul aria-label={t('Found')} className="absolute left-[12px] top-full mt-1 w-[min(420px,calc(100%-24px))] overflow-hidden rounded-lg border border-slate-600 bg-slate-800 shadow-lg">
            {found.map(f => (
              <li key={f.id}>
                <button type="button" onClick={() => go(f.id)} className="block min-h-[40px] w-full truncate px-3 text-left text-white hover:bg-slate-700">
                  {f.title} <span className="text-xs text-slate-300">{f.detail}</span>
                </button>
              </li>
            ))}
            {!found.length && <li className="px-3 py-2 text-slate-300">{t('Nothing by that name in the collection.')}</li>}
          </ul>
        )}
      </form>
      {/* A pinch here zooms the graph, not the text. */}
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row short:flex-row">
      <div
        ref={box}
        onPointerDownCapture={() => { used.current = true }}
        onWheelCapture={() => { used.current = true }}
        onTouchStart={e => e.nativeEvent.stopImmediatePropagation()} className={`relative isolate min-h-0 min-w-0 flex-1 touch-none overflow-hidden [&_rect]:fill-black! ${ready ? '' : 'invisible'} ${packed ? '[&_.year-label]:hidden!' : ''}`}
      >
        {size.width > 0 && (
          <Graph
            // Also wakes the drawing up, which stands still once nothing has changed for a while.
            isCompact={packed}
            nodes={shown.nodes}
            links={shown.links}
            width={size.width}
            height={size.height}
            onNodeClick={select}
            expandingNodeId={litId}
            newChildNodeIds={lit}
          />
        )}
      </div>
        {menu && selected && details && (
          <div
            data-menu
            aria-label={selected.title}
            className="fixed z-50 flex max-h-[calc(50dvh-20px)] w-60 flex-col overflow-y-auto rounded-lg border border-slate-600 bg-slate-900 py-1 text-sm text-slate-100 shadow-xl"
            style={{ left: Math.max(8, Math.min(menu.x + 14, innerWidth - 248)), ...(menu.y < innerHeight / 2 ? { top: menu.y + 14 } : { bottom: innerHeight - menu.y + 14 }) }}
          >
            {'versions' in details && details.versions!.filter(v => v.video && catalog.length).slice(0, 6).map((v, i) => (
              <button key={i} type="button" className={MENU_ITEM} onClick={() => { play(v.video); setMenu(null) }}>
                <span aria-hidden className="text-indigo-300">▶</span> {t('Play')} {names(v.by)}{v.year ? ` ${v.year}` : ''}
              </button>
            ))}
            {more > 0 && (
              <button type="button" className={MENU_ITEM} onClick={() => void expand(String(selected.id))}>{moreLabel}</button>
            )}
            {itsLeaves.length > 0 && (
              <button type="button" className={MENU_ITEM} onClick={() => void expand(itsLeaves.slice(0, LEAVES))}>
                {t('Expand its leaf nodes')} ({itsLeaves.length})
              </button>
            )}
            <button type="button" className={MENU_ITEM} onClick={() => go(String(selected.id))}>{t('Start a new graph here')}</button>
            {inBrowse && <Link href="/browse" onClick={() => askPage('/browse', { artist: inBrowse })} className={MENU_ITEM}>{t('Find in Browse')}</Link>}
          </div>
        )}
        {listed && shown.nodes.length > 0 && (
          <section
            aria-label={t('Connections in words')}
            className="relative max-h-[40%] shrink-0 overflow-y-auto border-t border-slate-700 bg-slate-900 p-3 pr-12 text-sm text-slate-100 sm:max-h-none sm:w-[300px] sm:border-l sm:border-t-0 short:max-h-none short:w-[240px] short:border-l short:border-t-0"
          >
            <button
              type="button"
              aria-label={t('Close')}
              onClick={() => {
                setListed(false)
                void select(null)
              }}
              className="absolute right-1 top-1 flex size-[40px] items-center justify-center text-lg text-slate-300 hover:text-white"
            >
              ×
            </button>
            {selected && details && <>
            <h1 className="font-semibold">{selected.title}</h1>
            {'versions' in details && (
              <ul className="mt-1">
                {details.versions!.map((v, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      disabled={!v.video || !catalog.length}
                      onClick={() => play(v.video)}
                      className="min-h-[36px] w-full rounded px-1 text-left enabled:hover:bg-slate-800 disabled:text-slate-400"
                    >
                      <span aria-hidden className={v.video === playingVideo && v.video ? 'text-emerald-300' : 'text-indigo-300'}>{v.video === playingVideo && v.video ? '♪' : v.video ? '▶' : '·'}</span>{' '}
                      {names(v.by)}
                      {v.year ? <span className="text-slate-300"> {v.year}</span> : null}
                      {!v.video && ` ${t('(no video yet)')}`}
                    </button>
                    {v.with.length > 0 && <p className="mb-1 px-1 text-xs leading-snug text-slate-300">{t('with')} {players(v)}</p>}
                  </li>
                ))}
              </ul>
            )}
            {'name' in details && !linked && <p className="mt-1 text-slate-300">{t('No connections to other artists in the collection.')}</p>}
            <p className="mt-1 flex flex-wrap items-center gap-x-4">
              {more > 0 && (
                <button type="button" onClick={() => void expand(String(selected.id))} className="min-h-[36px] text-indigo-300 underline hover:text-white">
                  {moreLabel}
                </button>
              )}
              {inBrowse && (
                <Link href="/browse" onClick={() => askPage('/browse', { artist: inBrowse })} className="flex min-h-[36px] items-center text-indigo-300 underline hover:text-white">
                  {t('In Browse')}
                </Link>
              )}
            </p>
            {'photo' in details && details.photo && (
              <a href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(details.photo)}`} target="_blank" rel="noopener noreferrer" className="text-xs text-slate-400 underline hover:text-white">
                {t('Photo: Wikimedia Commons')}
              </a>
            )}
            </>}
            {/* A song's recordings are listed above. */}
            {(!selected || selected.is_person) && <>
            <h2 className={`font-semibold ${selected ? 'mt-3 border-t border-slate-700 pt-3' : ''}`}>
              {t(selected ? 'Connected through' : 'How they are connected')}
            </h2>
            <ul>
              {listing.map(({ song, people }) => {
                const shownIds = new Set(people.map(p => String(p.id)))
                const name = ({ id, name }: { id: string; name: string }) => {
                  const person = people.find(p => p.id === id)
                  if (!person || id === selected?.id) return <span className="font-medium text-white">{name}</span>
                  return <button type="button" onClick={() => void select(person)} className="inline py-1 text-left text-indigo-300 hover:text-white hover:underline">{name}</button>
                }
                return (
                  <li key={song.id} className="mt-2">
                    <button type="button" onClick={() => void select(song)} className="min-h-[32px] text-left font-medium text-white hover:underline">
                      {song.title}
                    </button>
                    <ul className="border-l border-slate-600 pl-2">
                      {recordingsOf(String(song.id), shownIds).map((r, i) => (
                        <li key={i} className="py-1.5 leading-snug text-slate-300">
                          {r.by.map((p, n) => <Fragment key={p.id}>{n > 0 && (n === r.by.length - 1 ? t(' and ') : ', ')}{name(p)}</Fragment>)}
                          {' '}{t(r.by.length > 1 ? 'recorded it together' : 'recorded it')}{r.year ? ` ${t('in {year}', { year: r.year })}` : ''}
                          {r.with.map((p, n) => (
                            <Fragment key={p.id}>
                              {n === 0 ? ` ${t('with')} ` : n === r.with.length - 1 ? t(' and ') : ', '}{name(p)}{p.part && ` (${p.part})`}
                            </Fragment>
                          ))}
                        </li>
                      ))}
                    </ul>
                  </li>
                )
              })}
            </ul>
            </>}
            {selected && (
              <button type="button" onClick={() => void select(null)} className="mt-2 min-h-[36px] text-indigo-300 underline hover:text-white">
                {t('List the whole graph')} ({inWords.length} {t(inWords.length === 1 ? 'song' : 'songs')})
              </button>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
