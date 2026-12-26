'use client'

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  takeEmbedHandoffForInitialState,
} from '@johndimm/constellations/sessionHandoff'
import type { GraphNode } from '@johndimm/constellations/types'
import { useFullPageConstellationsHost } from '@johndimm/constellations/host'
import { readNowPlayingSnapshot } from '@/app/lib/nowPlayingBridge'

const ConstellationsApp = lazy(() =>
  import('@johndimm/constellations/host').then((m) => ({ default: m.App }))
)

function PlayerConstellationsInner({
  onNewChannelFromNode,
}: {
  onNewChannelFromNode?: (node: GraphNode) => void
}) {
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

  if (!ready) {
    return (
      <div className="h-full bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Loading graph…
      </div>
    )
  }

  return (
    <div className="h-full w-full relative overflow-hidden">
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
        onNewChannelFromNode={onNewChannelFromNode}
      />
    </div>
  )
}

export default function PlayerConstellationsEmbed({
  onNewChannelFromNode,
}: {
  onNewChannelFromNode?: (node: GraphNode) => void
}) {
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
              <PlayerConstellationsInner onNewChannelFromNode={onNewChannelFromNode} />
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
