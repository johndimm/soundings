'use client'

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  takeEmbedHandoffForInitialState,
} from '@johndimm/constellations/sessionHandoff'
import type { GraphNode } from '@johndimm/constellations/types'
import { useFullPageConstellationsHost } from '@johndimm/constellations/host'
import { readNowPlayingSnapshot } from '@/app/lib/nowPlayingBridge'
import { artistKey, loadBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'

const ConstellationsApp = lazy(() =>
  import('@johndimm/constellations/host').then((m) => ({ default: m.App }))
)

function PlayerConstellationsInner() {
  const sp = useSearchParams()
  const qParam = (sp.get('q') ?? '').trim()
  const expandParam = (sp.get('expand') ?? '').trim()
  const [embedReturnHandoff] = useState(() => {
    const h = takeEmbedHandoffForInitialState()
    // Only restore session if it has actual graph nodes — otherwise let the
    // now-playing bridge drive the search (skipPlayerBootstrapRef stays false).
    return h?.graph?.nodes?.length ? h : null
  })

  const { ready, externalSearch, autoExpandTitles, nowPlayingKey } = useFullPageConstellationsHost({
    qParam,
    expandParam,
    skipUrlAndPlayerBridge: false,
    getPlayerSnapshot: readNowPlayingSnapshot,
    nowPlayingBumperEvent: 'soundings-now-playing',
  })

  // The clicked node, when it is an artist or a song we have.
  const router = useRouter()
  const [match, setMatch] = useState<{ artist: string; songs: number } | { song: FlatSong } | null>(null)
  const clickedRef = useRef<GraphNode | null>(null)
  const onNodeNavigate = async (node: GraphNode) => {
    clickedRef.current = node
    setMatch(null)
    const catalog = (await loadBrowseCatalog().catch(() => [])).filter(s => s.videoId)
    if (clickedRef.current !== node) return

    // Titles can say more: "Queen (band)", "Sympathy for the Devil (the Rolling Stones)".
    const [, name, extra = ''] = node.title.match(/^(.*?)(?: \(([^()]*)\))?$/) ?? [, node.title]
    const plain = (t: string) => ` ${artistKey(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
    const about = plain(`${extra} ${node.description ?? ''}`)
    // A title alone is not enough: many songs share one.
    const song = catalog.find(s =>
      [artistKey(node.title), artistKey(name)].includes(artistKey(s.title)) && about.includes(plain(s.artist)))
    if (song) {
      // Nothing to offer for the song that is already on.
      if (song.videoId !== localStorage.getItem('earprint-now-playing-id')) setMatch({ song })
      return
    }

    const byArtist = catalog.filter(s => artistKey(s.artist) === artistKey(name))
    if (byArtist.length > 0 && !catalog.some(s => artistKey(s.artist) === artistKey(extra))) {
      setMatch({ artist: byArtist[0].artistName, songs: byArtist.length })
    }
  }

  const openMatch = () => {
    if (!match) return
    if ('artist' in match) return router.push(`/browse?artist=${encodeURIComponent(match.artist)}`)
    const { videoId, title, artist, album, note, channel } = match.song
    window.dispatchEvent(new CustomEvent('earprint-browse-play', {
      detail: { playlist: [{ videoId, title, artist, album, note, channel }], startIndex: 0 },
    }))
    setMatch(null)
  }

  if (!ready) {
    return (
      <div className="h-full bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Loading graph…
      </div>
    )
  }

  return (
    <div className="isolate h-full w-full relative overflow-hidden">
      <ConstellationsApp
        embedded
        hideHeader
        hideControlPanel
        showExtensionWhenPanelHidden={false}
        hideSidebar
        externalSearch={
          externalSearch
            ? { ...externalSearch, typeHint: 'Music' }
            : qParam
            ? { term: qParam, id: `q:${qParam}`, typeHint: 'Music' }
            : null
        }
        onExternalSearchConsumed={() => {}}
        autoExpandMatchTitles={autoExpandTitles}
        nowPlayingKey={nowPlayingKey}
        initialSession={embedReturnHandoff}
        onNodeNavigate={onNodeNavigate}
      />
      {/* z-index: above the sheet that the map's node menu lays over everything (999998). */}
      {match && (
        <button
          type="button"
          onClick={openMatch}
          className="absolute bottom-[12px] left-1/2 z-[1000000] min-h-[40px] max-w-[90%] -translate-x-1/2 truncate rounded-full bg-indigo-600 px-4 text-sm font-semibold text-white shadow-lg hover:bg-indigo-500"
        >
          {'song' in match
            ? `▶ Play ${match.song.title}`
            : `${match.artist}: ${match.songs === 1 ? '1 song' : `${match.songs} songs`} in Browse ›`}
        </button>
      )}
    </div>
  )
}

export default function PlayerConstellationsEmbed() {
  const mapRef = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(true)

  useEffect(() => {
    const el = mapRef.current
    if (!el) return
    const observer = new IntersectionObserver(entries => {
      const e = entries[entries.length - 1]
      const most = Math.min(e.boundingClientRect.height, e.rootBounds?.height ?? window.innerHeight)
      setInView(e.intersectionRect.height >= most * 0.9)
    }, {
      rootMargin: '-44px 0px 0px 0px', // the header covers the top of the page
      threshold: Array.from({ length: 41 }, (_, i) => i / 40),
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div id="soundings-constellations" className="w-full shrink-0">
      <div className="mx-auto w-full max-w-[800px] pb-4 short:max-w-none">
        {/* As tall as the player above it: a 16:9 video plus the song and buttons (about 205px), or, on a phone
            held sideways, just the video beside them. Padding percentages are of the width. In px so that
            pinching the text does not resize the map. */}
        <div ref={mapRef} className="relative scroll-mt-[52px] pt-[calc(56.25%+205px)] short:pt-[min(33.75%,calc(100dvh-72px))]">
          <div className="absolute inset-0">
            <Suspense
              fallback={
                <div className="h-full bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
                  Loading graph…
                </div>
              }
            >
              <PlayerConstellationsInner />
            </Suspense>
          </div>
          {/* The map takes every drag and wheel turn for itself. Until most of it is showing, this cover lets them
              scroll the page, and a click brings the map into view. */}
          {!inView && (
            <button
              type="button"
              aria-label="Bring the map into view"
              onClick={() => mapRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
              className="absolute inset-0 z-50 cursor-pointer"
            />
          )}
        </div>
      </div>
    </div>
  )
}
