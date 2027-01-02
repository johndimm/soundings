'use client'

import { askPage, useAskedFor } from '@/app/lib/ask'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AppHeader from '@/app/components/AppHeader'
import { getCachedBrowseCatalog, loadBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'
import { SONG_SHOWN, songInPlayer } from '@/app/lib/inPlayer'
import { clearLimits, describeLimits, fitsLimits, useChannelsOn, useFavorites, useLimits } from '@/app/lib/limits'
import { ownViews, songsIn, useMyChannels } from '@/app/lib/myChannels'
import LimitsPanel from '@/app/player/LimitsPanel'
import { useT } from '@/app/components/Language'
import { arrange } from './arrange'

/** One set: where it is, in picture widths, and what is in it. */
type Place = { key: string; x: number; y: number; near: string[]; title: string; channel: string; songs: FlatSong[]; picture: string; of: number }
type View = { x: number; y: number; scale: number }

const PLAYING = '#f59e0b'
const SELECTED = '#818cf8'
const MAX_SCALE = 260
/** Pictures this wide have room for a title below. */
const TITLES_FROM = 64

/** Near enough to see one set and its neighbours well. */
const closeUp = (width: number) => Math.min(170, width / 3.4)

const PANEL_KEY = 'earprint-map-panel'

/** Which way each arrow key looks, and how far it goes: at once, and per second while it is held. */
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const FIRST_STEP = 40
const HELD_SPEED = 800

const setKey = (s: FlatSong) => `${s.channelSlug}/${s.set}`

async function loadPlaces(): Promise<Place[]> {
  const [songs, spots] = await Promise.all([
    loadBrowseCatalog(),
    fetch('/api/set-map').then(r => r.json()) as Promise<Pick<Place, 'key' | 'x' | 'y' | 'near' | 'picture'>[]>,
  ])
  const bySet = new Map<string, FlatSong[]>()
  for (const s of songs) if (s.videoId) bySet.set(setKey(s), [...(bySet.get(setKey(s)) ?? []), s])
  return spots.flatMap(spot => {
    const own = bySet.get(spot.key)
    if (!own) return []
    const picture = own.some(s => s.videoId === spot.picture) ? spot.picture : own[0].videoId!
    return [{ ...spot, title: own[0].set, channel: own[0].channel, songs: own, of: own.length, picture }]
  })
}

/** Breaks a title over at most two lines of the given width. */
function twoLines(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines = ['']
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim()
    if (ctx.measureText(longer).width <= width || !lines.at(-1)) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  if (lines.length > 2) lines[1] += '…'
  return lines.slice(0, 2).map(line => {
    if (ctx.measureText(line).width <= width) return line
    while (line && ctx.measureText(`${line}…`).width > width) line = line.slice(0, -1).replace(/…$/, '')
    return `${line}…`
  })
}

export default function MapPage() {
  const [everything, setEverything] = useState<Place[]>([])
  const t = useT()
  const limits = useLimits()
  const favorites = useFavorites()
  const channelsOn = useChannelsOn()
  const mine = useMyChannels()
  const [inPlayer, setInPlayer] = useState<FlatSong | null>(null)
  /** The sets of the chosen channels with a song that fits Views, with only those songs. */
  const fitting = useMemo(() => {
    /** The songs of their own channels: whether Views count for them. A favorite is known by its video. */
    const own = new Map<FlatSong | string, boolean>()
    for (const c of mine.filter(c => channelsOn.includes(c.name))) {
      for (const s of songsIn(c.selection, everything.flatMap(p => p.songs), favorites)) {
        const key = s.channelSlug === 'favorites' ? s.videoId! : s
        own.set(key, own.get(key) || !!ownViews(c))
      }
    }
    return everything.flatMap(p => {
      const whole = channelsOn.includes('All') || channelsOn.includes(p.channel)
      const songs = p.songs.filter(s => own.get(s) || ((whole || own.has(s) || own.has(s.videoId!)) && fitsLimits(s, limits, favorites)))
      return songs.length ? [{ ...p, songs, of: p.songs.length }] : []
    })
  }, [everything, limits, favorites, channelsOn, mine])
  /** The set of the song in the player is on the map even if nothing in it fits, so that it can be found. */
  const alsoKey = inPlayer && !fitting.some(p => p.key === setKey(inPlayer)) ? setKey(inPlayer) : null
  /** The same, moved together. */
  const places = useMemo(() => {
    const also = everything.find(p => p.key === alsoKey)
    return arrange(also ? [...fitting, also] : fitting, everything.length)
  }, [everything, fitting, alsoKey])
  const [failed, setFailed] = useState(false)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  /** Player and Browse send people here to change Views. */
  const asked = useAskedFor('/map')
  /** The Views panel is off the screen. A phone starts without it. */
  const [away, setAway] = useState(() => {
    if (typeof window === 'undefined') return true
    if (asked?.get('views')) return false
    const last = localStorage.getItem(PANEL_KEY)
    return last ? last === 'away' : window.innerWidth < 900
  })
  const slide = (off: boolean) => {
    setAway(off)
    try { localStorage.setItem(PANEL_KEY, off ? 'away' : 'here') } catch {}
  }
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  /** Where each picture is drawn right now, and how big, 0 to 1: they glide to new places. */
  const drawn = useRef(new Map<string, { place: Place; x: number; y: number; size: number }>())
  const view = useRef<View | null>(null)
  /** The last view that showed everything. */
  const fit = useRef<View | null>(null)
  /** The view goes to the set of each new song, until someone looks elsewhere. */
  const follows = useRef(!asked)
  const pictures = useRef(new Map<string, HTMLImageElement>())
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const moved = useRef(false)
  const frame = useRef(0)
  const flight = useRef(0)

  const byKey = useMemo(() => new Map(places.map(p => [p.key, p])), [places])
  const selected = byKey.get(selectedKey ?? '') ?? null
  const hovered = byKey.get(hoveredKey ?? '') ?? null
  /** The set of the song in the player, also when it isn't among those chosen. */
  const playing = (inPlayer && byKey.get(setKey(inPlayer))) ?? null
  /** The middle of each channel's sets, for its name. */
  const channels = useMemo(() => {
    const own = new Map<string, Place[]>()
    for (const p of places) own.set(p.channel, [...(own.get(p.channel) ?? []), p])
    const middle = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)]
    return [...own].sort((a, b) => b[1].length - a[1].length)
      .map(([name, sets]) => ({ name, x: middle(sets.map(p => p.x)), y: middle(sets.map(p => p.y)) }))
  }, [places])

  /** The view that shows everything, beside the open panel, or below it on a narrow screen. */
  const fitted = useCallback((): View => {
    const canvas = canvasRef.current!
    const panel = panelRef.current
    const open = panel && !panel.inert
    const beside = open && canvas.clientWidth >= 900 ? panel.offsetLeft + panel.offsetWidth : 0
    const below = open && canvas.clientWidth < 640 ? panel.offsetTop + panel.offsetHeight : 0
    const [xs, ys] = [places.map(p => p.x), places.map(p => p.y)]
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const scale = Math.min((canvas.clientWidth - beside) / (x1 - x0 + 2), (canvas.clientHeight - below) / (y1 - y0 + 2), closeUp(canvas.clientWidth))
    fit.current = { x: (x0 + x1) / 2 - beside / 2 / scale, y: (y0 + y1) / 2 - below / 2 / scale, scale }
    return fit.current
  }, [places])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !canvas.clientWidth) return
    const [w, h] = [canvas.clientWidth, canvas.clientHeight]
    if (!places.length && !view.current) return
    // Opens on the set that is playing, or on everything for someone who came to change Views. With nothing playing, a phone is too small to start with everything.
    view.current ??= asked ? fitted() : playing ? { x: playing.x, y: playing.y, scale: closeUp(w) } : w < 640 ? { ...fitted(), scale: 56 } : fitted()
    const { x, y, scale } = view.current
    const dpr = window.devicePixelRatio || 1
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const at = (p: { key?: string; x: number; y: number }) => {
      const { x: px, y: py } = drawn.current.get(p.key ?? '') ?? p
      return { sx: (px - x) * scale + w / 2, sy: (py - y) * scale + h / 2 }
    }

    const near = new Set(selected?.near)
    if (selected) {
      const from = at(selected)
      ctx.strokeStyle = SELECTED
      ctx.lineWidth = 2
      for (const key of near) {
        const other = byKey.get(key)
        if (!other) continue
        const to = at(other)
        ctx.beginPath()
        ctx.moveTo(from.sx, from.sy)
        ctx.lineTo(to.sx, to.sy)
        ctx.stroke()
      }
    }

    const redraw = () => {
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => drawRef.current())
    }
    const picture = (name: string) => {
      const url = `https://i.ytimg.com/vi/${name}.jpg`
      let img = pictures.current.get(url)
      if (!img) {
        img = new Image()
        img.onload = redraw
        img.src = url
        pictures.current.set(url, img)
      }
      return img.complete && img.naturalWidth ? img : null
    }

    const full = Math.max(4, scale * (scale < TITLES_FROM ? 0.96 : 0.94))
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    const size = Math.max(10, Math.min(14, scale / 9))
    const titleFont = `${size}px Arial, Helvetica, sans-serif`
    for (const { place, size: grown } of drawn.current.values()) {
      const p = byKey.get(place.key) ?? place
      const side = full * grown
      const { sx, sy } = at(p)
      if (sx < -scale || sx > w + scale || sy < -scale || sy > h + scale) continue
      ctx.globalAlpha = selected && p !== selected && !near.has(p.key) ? 0.35 : 1
      const small = picture(`${p.picture}/default`)
      const img = (side * dpr > 90 && picture(`${p.picture}/hqdefault`)) || small
      if (img) {
        // The middle square: the whole cover when the video shows one.
        const cut = img.naturalHeight * 0.74
        ctx.drawImage(img, (img.naturalWidth - cut) / 2, (img.naturalHeight - cut) / 2, cut, cut, sx - side / 2, sy - side / 2, side, side)
      } else {
        ctx.fillStyle = '#27272a'
        ctx.fillRect(sx - side / 2, sy - side / 2, side, side)
      }
      const ring = p === selected ? SELECTED : p === playing ? PLAYING : p === hovered ? '#ffffff' : null
      if (ring) {
        ctx.globalAlpha = 1
        ctx.strokeStyle = ring
        ctx.lineWidth = Math.max(3, Math.min(5, scale / 22))
        ctx.strokeRect(sx - side / 2, sy - side / 2, side, side)
      }
      if (scale >= TITLES_FROM && grown > 0.9) {
        ctx.font = titleFont
        ctx.fillStyle = '#e4e4e7'
        twoLines(ctx, p.title, scale * 1.06).forEach((line, i) => ctx.fillText(line, sx, sy + side / 2 + 3 + i * size * 1.1))
      }
    }
    ctx.globalAlpha = 1

    // Channel names, biggest channels first, leaving out any that would cover another.
    if (scale < TITLES_FROM) {
      ctx.font = `bold ${w < 640 ? 11 : 13}px Arial, Helvetica, sans-serif`
      ctx.textBaseline = 'middle'
      const taken: [number, number, number][] = []
      for (const c of channels) {
        const { sx, sy } = at(c)
        const half = ctx.measureText(t(c.name)).width / 2 + 7
        if (taken.some(([tx, ty, th]) => Math.abs(tx - sx) < th + half + 4 && Math.abs(ty - sy) < 26)) continue
        taken.push([sx, sy, half])
        ctx.fillStyle = 'rgba(24,24,27,0.82)'
        ctx.beginPath()
        ctx.roundRect(sx - half, sy - 11, half * 2, 22, 11)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.fillText(t(c.name), sx, sy + 1)
      }
    }
  }, [places, byKey, channels, selected, hovered, playing, fitted, asked, t])

  const drawRef = useRef(draw)
  useEffect(() => {
    drawRef.current = draw
    draw()
  }, [draw])

  // Other choices are a reason to look at all that fits.
  const chosen = useRef({ limits, channelsOn })
  useEffect(() => {
    if (chosen.current.limits !== limits || chosen.current.channelsOn !== channelsOn) follows.current = false
    chosen.current = { limits, channelsOn }
  }, [limits, channelsOn])

  // When Views changes, the pictures glide to their new places, and the view follows.
  useEffect(() => {
    const before = new Map(drawn.current)
    const settled = new Map(places.map(p => [p.key, { place: p, x: p.x, y: p.y, size: 1 }]))
    // The same sets where they were: nothing to follow.
    if (before.size === settled.size && places.every(p => before.get(p.key)?.x === p.x && before.get(p.key)?.y === p.y)) {
      drawn.current = settled
      drawRef.current()
      return
    }
    if (!before.size || !view.current || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      drawn.current = settled
      if (before.size && places.length && !follows.current) view.current = fitted()
      drawRef.current()
      return
    }
    const from = view.current
    const to = places.length && !follows.current ? fitted() : from
    const start = performance.now()
    cancelAnimationFrame(flight.current)
    const step = (now: number) => {
      const part = Math.min(1, Math.max(0, (now - start) / 500))
      const e = 1 - (1 - part) ** 3
      const next: typeof drawn.current = new Map()
      for (const [key, b] of before) if (!settled.has(key) && part < 1) next.set(key, { ...b, size: b.size * (1 - e) })
      for (const [key, s] of settled) {
        const b = before.get(key)
        next.set(key, b ? { ...s, x: b.x + (s.x - b.x) * e, y: b.y + (s.y - b.y) * e, size: b.size + (1 - b.size) * e } : { ...s, size: e })
      }
      drawn.current = next
      if (to !== from) view.current = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, scale: from.scale * (to.scale / from.scale) ** e }
      drawRef.current()
      if (part < 1) gliding = requestAnimationFrame(step)
    }
    let gliding = requestAnimationFrame(step)
    return () => cancelAnimationFrame(gliding)
  }, [places, fitted])

  const redraw = () => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => drawRef.current())
  }

  /** Zooms so that what is at (sx, sy) stays there. */
  const zoom = useCallback((factor: number, sx?: number, sy?: number) => {
    const canvas = canvasRef.current
    const v = view.current
    if (!canvas || !v || !places.length) return
    follows.current = false
    cancelAnimationFrame(flight.current)
    const [dx, dy] = [(sx ?? canvas.clientWidth / 2) - canvas.clientWidth / 2, (sy ?? canvas.clientHeight / 2) - canvas.clientHeight / 2]
    const scale = Math.max(Math.min(fitted().scale, 20) * 0.8, Math.min(MAX_SCALE, v.scale * factor))
    view.current = { x: v.x + dx / v.scale - dx / scale, y: v.y + dy / v.scale - dy / scale, scale }
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => drawRef.current())
  }, [fitted, places.length])

  useEffect(() => {
    const update = () => setInPlayer(songInPlayer(getCachedBrowseCatalog() ?? []) ?? null)
    let gone = false
    loadPlaces().then(all => {
      // In development React runs this twice: arranging the sets again would move the view off the song.
      if (gone) return
      update()
      setEverything(all)
    }).catch(() => setFailed(true))
    window.addEventListener(SONG_SHOWN, update)
    return () => {
      gone = true
      window.removeEventListener(SONG_SHOWN, update)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current!
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = canvas.getBoundingClientRect()
      const lines = e.deltaMode === 1 ? 16 : 1
      zoom(Math.exp(-e.deltaY * lines * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - box.left, e.clientY - box.top)
    }
    // A pinch here zooms the map, not the text.
    const keep = (e: TouchEvent) => e.stopPropagation()
    canvas.addEventListener('wheel', onWheel, { passive: false })
    canvas.addEventListener('touchstart', keep, { passive: true })
    const observer = new ResizeObserver(() => drawRef.current())
    observer.observe(canvas)
    return () => {
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('touchstart', keep)
      observer.disconnect()
    }
  }, [zoom])

  useEffect(() => {
    if (!places.length) return
    const [xs, ys] = [places.map(p => p.x), places.map(p => p.y)]
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const held = new Set<string>()
    let next = 0
    let last = 0
    const pan = (keys: Iterable<string>, distance: number) => {
      const v = view.current
      if (!v) return
      let [dx, dy] = [0, 0]
      for (const key of keys) {
        dx += ARROWS[key][0]
        dy += ARROWS[key][1]
      }
      const far = distance / v.scale / (Math.hypot(dx, dy) || 1)
      // Not past the last pictures, unless it was already dragged there.
      view.current = {
        ...v,
        x: Math.max(Math.min(x0, v.x), Math.min(Math.max(x1, v.x), v.x + dx * far)),
        y: Math.max(Math.min(y0, v.y), Math.min(Math.max(y1, v.y), v.y + dy * far)),
      }
      drawRef.current()
    }
    const step = (now: number) => {
      pan(held, (HELD_SPEED * Math.min(100, Math.max(0, now - last))) / 1000)
      last = now
      next = requestAnimationFrame(step)
    }
    const stop = () => {
      held.clear()
      cancelAnimationFrame(next)
    }
    const onDown = (e: KeyboardEvent) => {
      if (!(e.key in ARROWS) || e.altKey || e.ctrlKey || e.metaKey) return
      // The year slider has its own use for them.
      if (panelRef.current?.contains(e.target as Node)) return
      e.preventDefault()
      follows.current = false
      if (held.has(e.key)) return
      cancelAnimationFrame(flight.current)
      setHoveredKey(null)
      pan([e.key], FIRST_STEP)
      held.add(e.key)
      if (held.size > 1) return
      last = performance.now()
      next = requestAnimationFrame(step)
    }
    const onUp = (e: KeyboardEvent) => {
      // A Mac doesn't report keys let go while ⌘ is down.
      if (e.key === 'Meta') stop()
      if (held.delete(e.key) && !held.size) stop()
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', stop)
    return () => {
      stop()
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', stop)
    }
  }, [places])

  const flyTo = (to: View) => {
    const from = view.current
    if (!from) return
    cancelAnimationFrame(flight.current)
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 450)
      const e = 1 - (1 - t) ** 3
      view.current = {
        x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, scale: from.scale * (to.scale / from.scale) ** e,
      }
      drawRef.current()
      if (t < 1) flight.current = requestAnimationFrame(step)
    }
    flight.current = requestAnimationFrame(step)
  }

  // Opening or closing the panel leaves more or less room for everything.
  const refit = useRef(() => {})
  useEffect(() => {
    refit.current = () => {
      const [v, f] = [view.current, fit.current]
      // Leaving the page takes the map away before this stops watching the panel.
      if (!canvasRef.current || !places.length || !v || !f || Math.abs(v.scale / f.scale - 1) > 0.01 || Math.hypot(v.x - f.x, v.y - f.y) * f.scale > 2) return
      const to = fitted()
      if (Math.abs(to.scale / v.scale - 1) > 0.01 || Math.hypot(v.x - to.x, v.y - to.y) * v.scale > 2) flyTo(to)
    }
  })
  useEffect(() => refit.current(), [away])
  const loaded = everything.length > 0
  useEffect(() => {
    if (!panelRef.current) return
    const observer = new ResizeObserver(() => refit.current())
    observer.observe(panelRef.current)
    return () => observer.disconnect()
  }, [loaded])

  useEffect(() => {
    const v = view.current
    if (!playing || !v || !follows.current) return
    const to = { x: playing.x, y: playing.y, scale: closeUp(canvasRef.current!.clientWidth) }
    if (Math.abs(to.scale / v.scale - 1) > 0.01 || Math.hypot(v.x - to.x, v.y - to.y) * v.scale > 2) flyTo(to)
  }, [playing])

  const goTo = (p: Place) => {
    setSelectedKey(p.key)
    flyTo({ x: p.x, y: p.y, scale: Math.max(view.current?.scale ?? 0, closeUp(canvasRef.current!.clientWidth)) })
  }

  const point = (e: React.PointerEvent) => {
    const box = canvasRef.current!.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }

  const placeAt = ({ x, y }: { x: number; y: number }) => {
    const canvas = canvasRef.current!
    const v = view.current
    if (!v) return null
    const [mx, my] = [(x - canvas.clientWidth / 2) / v.scale + v.x, (y - canvas.clientHeight / 2) / v.scale + v.y]
    return places.find(p => Math.abs(p.x - mx) <= 0.55 && my >= p.y - 0.5 && my <= p.y + 0.75) ?? null
  }

  const playSet = (p: Place) => {
    const playlist = p.songs.map(({ videoId, title, artist, album, note, channel, set }) => ({ videoId, title, artist, album, note, channel, set }))
    window.dispatchEvent(new CustomEvent('earprint-browse-play', { detail: { playlist, startIndex: 0 } }))
  }

  const performers = (p: Place) => {
    const names = [...new Set(p.songs.map(s => s.artistName))]
    return names.length > 4 ? `${names.slice(0, 4).join(', ')} ${t('and {n} more', { n: names.length - 4 })}` : names.join(', ')
  }

  /** What the map is limited to, in a few words. */
  const shown = [
    channelsOn.includes('All') ? '' : channelsOn.length > 2 ? t('{n} channels', { n: channelsOn.length }) : channelsOn.map(c => t(c)).join(t(' and ')),
    describeLimits(limits, t),
  ].filter(Boolean).join(' · ')

  const control = 'flex h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 px-2 text-sm font-semibold text-zinc-200 hover:bg-zinc-800'

  return (
    <div className="flex h-dvh flex-col bg-black text-white">
      <AppHeader />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={t('Every set in the collection, with similar sets near each other. Browse has the same sets as a list.')}
          className={`block h-full w-full touch-none ${hovered ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId)
            follows.current = false
            cancelAnimationFrame(flight.current)
            if (fingers.current.size === 0) moved.current = false
            fingers.current.set(e.pointerId, point(e))
          }}
          onPointerMove={e => {
            const now = point(e)
            const before = fingers.current.get(e.pointerId)
            const v = view.current
            if (!before) {
              if (e.pointerType === 'mouse') setHoveredKey(placeAt(now)?.key ?? null)
              return
            }
            if (!v) return
            const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1]
            if (!other && !moved.current && Math.hypot(now.x - before.x, now.y - before.y) < 5) return
            moved.current = true
            fingers.current.set(e.pointerId, now)
            // With two fingers each one moves the map by half, and spreading them zooms around the point between.
            const part = other ? 0.5 : 1
            view.current = { ...v, x: v.x - ((now.x - before.x) * part) / v.scale, y: v.y - ((now.y - before.y) * part) / v.scale }
            if (other) {
              const spread = (p: { x: number; y: number }) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y))
              zoom(spread(now) / spread(before), (now.x + other.x) / 2, (now.y + other.y) / 2)
            }
            redraw()
          }}
          onPointerUp={e => {
            fingers.current.delete(e.pointerId)
            if (!moved.current && fingers.current.size === 0) setSelectedKey(placeAt(point(e))?.key ?? null)
          }}
          onPointerCancel={e => { fingers.current.delete(e.pointerId) }}
          onPointerLeave={() => setHoveredKey(null)}
        />

        {everything.length > 0 && (
          <div ref={panelRef} inert={away} className={`transition-transform duration-300 ${away ? '-translate-x-[calc(100%+1rem)]' : ''} absolute left-3 top-3 max-h-[50%] w-[min(360px,calc(100%-4.75rem))] overflow-y-auto rounded-2xl [&_.fp_filter_panel>*]:basis-full! sm:max-h-[calc(100%-1.5rem)]`}>
            <LimitsPanel channelNames={channelsOn.join('\n')} playingId={inPlayer?.videoId ?? undefined} onClose={() => slide(true)} />
          </div>
        )}
        {everything.length > 0 && away && (
          <button
            type="button"
            onClick={() => slide(false)}
            title={t('Show Views')}
            className="absolute left-0 top-3 min-h-[40px] max-w-[calc(100%-4.5rem)] rounded-r-lg border border-l-0 border-zinc-700 bg-zinc-900 px-3 py-1.5 text-left text-sm font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            <span aria-hidden className="mr-1.5 text-zinc-400">▶</span>
            {t('Views')}
            {shown && <span className="font-normal text-amber-300"> {shown}</span>}
          </button>
        )}
        {everything.length > 0 && !fitting.length && (
          <p className="absolute inset-x-0 top-1/2 text-center text-sm text-zinc-300">
            {t('No set has a song like that.')}{' '}
            <button type="button" onClick={clearLimits} className="min-h-[36px] underline">{t('Clear Views')}</button>
          </p>
        )}

        {!everything.length && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
            {t(failed ? 'The map could not be loaded. Reload the page to try again.' : 'Loading the map…')}
          </p>
        )}

        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button type="button" aria-label={t('Zoom in')} onClick={() => zoom(1.5)} className={control}>+</button>
          <button type="button" aria-label={t('Zoom out')} onClick={() => zoom(1 / 1.5)} className={control}>−</button>
          <button type="button" onClick={() => { follows.current = false; if (places.length) flyTo(fitted()) }} className={control}>{t('Fit')}</button>
          {playing && (
            <button type="button" aria-label={t('Go to the set that is playing')} title={t('Go to the set that is playing')} onClick={() => { goTo(playing); follows.current = true }} className={control}>
              <span aria-hidden className="h-4 w-4 border-[3px]" style={{ borderColor: PLAYING }} />
            </button>
          )}
        </div>

        {hovered && hovered !== selected && (
          <div className="pointer-events-none absolute right-[4.5rem] top-3 max-w-[40%] rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-white">
            <p className="text-sm font-semibold">{hovered.title}</p>
            <p className="text-xs text-zinc-300">{t(hovered.channel)}</p>
          </div>
        )}

        {selected && (
          <section
            aria-label={t('Selected set')}
            className="absolute inset-x-0 bottom-0 max-h-[45%] overflow-y-auto border-t border-zinc-700 bg-zinc-900 p-3 sm:inset-x-auto sm:bottom-3 sm:right-3 sm:max-h-[60%] sm:w-[360px] sm:rounded-xl sm:border"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h1 className="font-semibold leading-snug">{selected.title}</h1>
                <p className="text-xs text-zinc-400">
                  {t(selected.channel)} · {selected.songs.length < selected.of ? `${t('{some} of {all} songs:', { some: selected.songs.length, all: selected.of })} ${describeLimits(limits, t)}` : `${selected.of} ${t(selected.of === 1 ? 'song' : 'songs')}`}
                </p>
              </div>
              <button type="button" aria-label={t('Close')} onClick={() => setSelectedKey(null)} className="-mr-1 -mt-1 h-[36px] w-[36px] shrink-0 rounded-lg text-zinc-400 hover:bg-zinc-800">✕</button>
            </div>
            <p className="mt-1 text-xs text-zinc-300">{performers(selected)}</p>
            <div className="mt-2 flex items-center gap-3">
              <button type="button" onClick={() => playSet(selected)} className="min-h-[40px] rounded-full bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500">
                ▶ {t('Play set')}
              </button>
              <Link
                href="/browse"
                onClick={() => askPage('/browse', { channel: selected.channel, set: selected.title })}
                className="flex min-h-[40px] items-center text-sm font-medium text-indigo-300 hover:underline"
              >
                {t('See the songs')}
              </Link>
            </div>
            {selected.near.some(key => byKey.has(key)) && <h2 className="mt-3 text-xs font-semibold text-zinc-400">{t('Most like it')}</h2>}
            <ul className="mt-1">
              {selected.near.flatMap(key => byKey.get(key) ?? []).map(p => (
                <li key={p.key}>
                  <button type="button" onClick={() => goTo(p)} className="min-h-[32px] w-full rounded px-1 py-1 text-left text-sm hover:bg-zinc-800">
                    {p.title} <span className="text-xs text-zinc-400">{t(p.channel)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
