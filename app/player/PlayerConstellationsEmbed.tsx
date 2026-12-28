'use client'

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  takeEmbedHandoffForInitialState,
} from '@johndimm/constellations/sessionHandoff'
import type { GraphLink, GraphNode } from '@johndimm/constellations/types'
import { useFullPageConstellationsHost } from '@johndimm/constellations/host'
import { readNowPlayingSnapshot } from '@/app/lib/nowPlayingBridge'
import { artistKey, loadBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'

const ConstellationsApp = lazy(() =>
  import('@johndimm/constellations/host').then((m) => ({ default: m.App }))
)

/** Why two things on the map are connected. Stays until closed, unlike the text that follows the mouse. */
function ConnectionCard({ link, onClose }: { link: GraphLink; onClose: () => void }) {
  const title = (end: GraphLink['source']) => (typeof end === 'object' ? end.title : '')
  const [from, to] = [title(link.source), title(link.target)]
  const { snippet, url, kind } = link.evidence ?? {}
  const why = [link.label, snippet].filter((t, i, all) => t?.trim() && all.indexOf(t) === i)
  return (
    <div
      role="status"
      className="absolute inset-x-[12px] top-[12px] z-[1000] mx-auto max-h-[60%] max-w-[480px] overflow-y-auto rounded-xl border border-slate-500 bg-slate-900 p-3 pr-12 text-sm text-slate-100 shadow-lg"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-1 top-1 flex size-[40px] items-center justify-center text-lg text-slate-300 hover:text-white"
      >
        ×
      </button>
      {from && to && <p className="font-semibold">{from} — {to}</p>}
      {why.map(t => <p key={t} className="mt-1 leading-snug">{t}</p>)}
      {!why.length && <p className="mt-1 text-slate-300">No explanation was found for this connection.</p>}
      {url && kind !== 'none' && (
        <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-indigo-300 underline">
          Source
        </a>
      )}
    </div>
  )
}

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

  // A node can lead back to an artist or a song we have.
  const router = useRouter()
  const [catalog, setCatalog] = useState<FlatSong[]>([])
  const [clicked, setClicked] = useState<GraphNode | null>(null)
  // The next song brings a new map, without the node that was clicked.
  const mapId = externalSearch?.id
  const [clickedMapId, setClickedMapId] = useState(mapId)
  if (mapId !== clickedMapId) {
    setClickedMapId(mapId)
    setClicked(null)
  }
  useEffect(() => {
    if (ready) loadBrowseCatalog().then(songs => setCatalog(songs.filter(s => s.videoId))).catch(() => {})
  }, [ready])

  const getNodeAction = (node: GraphNode): { label: string; run: () => void } | null => {
    // Titles can say more: "Queen (band)", "Sympathy for the Devil (the Rolling Stones)".
    const [, name, extra = ''] = node.title.match(/^(.*?)(?: \(([^()]*)\))?$/) ?? [, node.title]
    const plain = (t: string) => ` ${artistKey(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
    const about = plain(`${extra} ${node.description ?? ''}`)
    // A title alone is not enough: many songs share one.
    const song = catalog.find(s =>
      [artistKey(node.title), artistKey(name)].includes(artistKey(s.title)) && about.includes(plain(s.artist)))
    if (song) {
      const { videoId, title, artist, album, note, channel } = song
      // Nothing to offer for the song that is already on.
      if (videoId === localStorage.getItem('earprint-now-playing-id')) return null
      return {
        label: `▶ Play ${title}`,
        run: () => window.dispatchEvent(new CustomEvent('earprint-browse-play', {
          detail: { playlist: [{ videoId, title, artist, album, note, channel }], startIndex: 0 },
        })),
      }
    }
    // "Song (Someone)" that we don't have is not the artist of that name.
    if (catalog.some(s => artistKey(s.artist) === artistKey(extra))) return null

    const wanted = artistKey(name)
    const songs = catalog.filter(s => artistKey(s.artist) === wanted)
    // Otherwise someone we only have together with others: "Bill Haley and the Comets".
    // Full names only, or "Fire" would lead to Earth, Wind & Fire.
    const first = songs[0] ?? catalog.find(s => wanted.includes(' ') &&
      artistKey(s.artist).split(/,? and |, | ft\.? | feat\.? | with /).some(part => artistKey(part) === wanted))
    if (!first) return null
    const count = catalog.filter(s => s.artistName === first.artistName).length
    return {
      label: `${first.artistName}: ${count === 1 ? '1 song' : `${count} songs`} in Browse ›`,
      run: () => router.push(`/browse?artist=${encodeURIComponent(first.artistName)}`),
    }
  }
  const clickedAction = clicked && getNodeAction(clicked)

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
        onNodeNavigate={setClicked}
        getNodeAction={getNodeAction}
        hideFindBetterPhoto
        renderEvidencePopup={(link, onClose) => link && <ConnectionCard link={link} onClose={onClose} />}
      />
      {/* z-index: above the sheet that the map's node menu lays over everything (999998). */}
      {clickedAction && (
        <button
          type="button"
          onClick={() => {
            clickedAction.run()
            setClicked(null)
          }}
          className="absolute bottom-[12px] left-1/2 z-[1000000] min-h-[40px] max-w-[90%] -translate-x-1/2 truncate rounded-full bg-indigo-600 px-4 text-sm font-semibold text-white shadow-lg hover:bg-indigo-500"
        >
          {clickedAction.label}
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
    <div id="soundings-constellations" className="w-full shrink-0 short:sticky short:top-[8px]">
      <div className="mx-auto w-full max-w-[800px] pb-4 short:max-w-none short:pb-0">
        {/* As tall as the player above it: a 16:9 video plus the song and buttons (about 205px), or, on a phone
            held sideways, the height of the screen, staying in view beside the channels. Padding percentages are of the width. In px so that
            pinching the text does not resize the map. */}
        <div ref={mapRef} className="relative scroll-mt-[52px] pt-[calc(56.25%+205px)] short:pt-[calc(100dvh-72px)]">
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
