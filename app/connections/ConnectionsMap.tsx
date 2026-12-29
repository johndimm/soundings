'use client'

import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import type { ConstellationsSessionHandoffV1 } from '@johndimm/constellations/sessionHandoff'
import type { GraphLink, GraphNode } from '@johndimm/constellations/types'
import { readNowPlayingSnapshot } from '@/app/lib/nowPlayingBridge'
import { artistKey, loadBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'
import { coverFor, isMusicWork, isPerson, plain, splitTitle } from './covers'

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

/** The song a node stands for, if we have it. */
function findSong(catalog: FlatSong[], node: GraphNode) {
  const { name, extra } = splitTitle(node.title)
  const titles = [artistKey(node.title), artistKey(name)]
  const about = plain(`${extra} ${node.description ?? ''}`)
  // A title alone is not enough: many songs share one.
  const named = catalog.filter(s => titles.includes(artistKey(s.title)))
  // The name after the title decides: a description can mention others who recorded it.
  return named.find(s => plain(s.artist) === plain(extra)) ??
    (extra && catalog.some(s => plain(s.artist) === plain(extra)) ? undefined : named.find(s => about.includes(plain(s.artist))))
}

/** The cover of a song or album on the map. The map's own look-up finds hardly any. */
async function getNodeImage(node: GraphNode): Promise<string | null> {
  if (isPerson(node)) return null
  const catalog = (await loadBrowseCatalog().catch(() => [])).filter(s => s.videoId)
  const song = findSong(catalog, node)
  const { name, extra } = splitTitle(node.title)
  // The map calls some songs films. An artist's name after the title gives them away.
  if (!song && !isMusicWork(node) && !(extra && catalog.some(s => plain(s.artist) === plain(extra)))) return null
  const artist = song?.artist ?? (/^(\d{4} )?(song|album|single|ep|soundtrack)$/i.test(extra) ? '' : extra)
  return coverFor(name, artist, song && { album: song.album, picture: `https://i.ytimg.com/vi/${song.videoId}/hqdefault.jpg` })
}

type Song = { title: string; term: string }

/** The song that is playing, and how to look it up: with its artist, as many songs share a title. */
function readSong(): Song | null {
  const { track = '', artist = '' } = readNowPlayingSnapshot() ?? {}
  const title = track || artist
  if (!title) return null
  // Classical titles name the composer already.
  const saysWho = !track || !artist || /[:(~]/.test(track) || track.toLowerCase().includes(artist.toLowerCase())
  return { title, term: saysWho ? title : `${track} (${artist})` }
}

/** The map as it was left, so that coming back to this page costs nothing. */
let saved: { session: ConstellationsSessionHandoffV1; term: string } | null = null

/**
 * People and works connected to a song or anything else. Every look-up costs AI calls, so it happens only when
 * asked for: this page opens on the song that is playing, and stays put when the song changes.
 */
export default function ConnectionsMap() {
  const params = useSearchParams()
  // The player's button asks for its song; the menu goes back to the map as it was.
  const [restored] = useState(() =>
    saved && (params.get('now') !== '1' || saved.term === readSong()?.term) ? saved : null)
  const [song, setSong] = useState(readSong)
  /** What the map is about. `id` is 0 for a restored map, which needs no look-up. */
  const [shown, setShown] = useState(() => (restored ? { term: restored.term, id: 0 } : null))
  const [draft, setDraft] = useState('')
  const [clicked, setClicked] = useState<GraphNode | null>(null)

  const show = (term: string) => {
    setShown(prev => ({ term, id: (prev?.id ?? 0) + 1 }))
    setClicked(null)
  }
  if (!shown && song) show(song.term)

  useEffect(() => {
    const onSong = () => setSong(readSong())
    window.addEventListener('soundings-now-playing', onSong)
    return () => window.removeEventListener('soundings-now-playing', onSong)
  }, [])

  /** The look-up that is done. A song nobody has asked about before can take 20 seconds. */
  const [foundId, setFoundId] = useState(0)
  useEffect(() => {
    if (!shown?.id) return
    const { id, term } = shown
    const started = Date.now()
    const timer = setInterval(() => {
      const session = window.__soundingsConstellationsGetHandoff?.() as ConstellationsSessionHandoffV1 | null | undefined
      const found = session?.exploreTerm === term && session.graph.nodes.length > 1
      if (!found && Date.now() - started < 60_000) return
      setFoundId(id)
      clearInterval(timer)
    }, 500)
    return () => clearInterval(timer)
  }, [shown])

  const termRef = useRef('')
  useEffect(() => { termRef.current = shown?.term ?? '' }, [shown])
  // A layout effect, because the map takes its hook away before ordinary ones are cleaned up.
  useLayoutEffect(() => () => {
    const session = window.__soundingsConstellationsGetHandoff?.() as ConstellationsSessionHandoffV1 | null | undefined
    // One node alone is a look-up that hadn't finished. It starts again next time.
    saved = session && session.graph.nodes.length > 1 ? { session, term: termRef.current } : null
  }, [])

  // A node can lead back to an artist or a song we have.
  const router = useRouter()
  const [catalog, setCatalog] = useState<FlatSong[]>([])
  useEffect(() => {
    loadBrowseCatalog().then(songs => setCatalog(songs.filter(s => s.videoId))).catch(() => {})
  }, [])

  const getNodeAction = (node: GraphNode): { label: string; run: () => void } | null => {
    const { name, extra } = splitTitle(node.title)
    const song = findSong(catalog, node)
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
  const about = clicked && (clicked.wikiSummary || clicked.description)

  return (
    <div className="flex h-full flex-col">
      <form
        onSubmit={e => {
          e.preventDefault()
          if (draft.trim()) show(draft.trim())
          setDraft('')
        }}
        className="flex flex-wrap items-center gap-[8px] border-b border-slate-700 bg-slate-900 px-[12px] py-[6px] text-sm"
      >
        <input
          type="search"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder="Look up a person, song or album"
          aria-label="Look up a person, song or album"
          className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-800 px-3 text-white placeholder:text-slate-400 sm:max-w-[360px]"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="min-h-[36px] rounded-lg bg-indigo-600 px-4 font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
        >
          Look up
        </button>
        {song && song.term !== shown?.term && (
          <button
            type="button"
            onClick={() => show(song.term)}
            title="Show the connections of the song that is playing"
            className="min-h-[36px] max-w-full truncate rounded-lg border border-emerald-400 max-sm:w-full px-3 text-emerald-300 hover:bg-slate-800"
          >
            ♪ Show {song.title}
          </button>
        )}
      </form>
      <div id="soundings-constellations" className="relative isolate min-h-0 w-full flex-1 overflow-hidden bg-slate-950">
        <Suspense fallback={<p className="p-4 text-sm text-slate-300">Loading…</p>}>
          <ConstellationsApp
            embedded
            hideHeader
            // It would let anyone clear the stored answers, delete saved maps and expand everything at once.
            hideControlPanel
            showExtensionWhenPanelHidden={false}
            hideSidebar
            externalSearch={shown?.id ? { ...shown, typeHint: 'Music' } : null}
            autoExpandMatchTitles={shown?.id ? [shown.term] : null}
            nowPlayingKey={shown?.id ? String(shown.id) : null}
            initialSession={restored?.session}
            onNodeNavigate={setClicked}
            getNodeAction={getNodeAction}
            getNodeImage={getNodeImage}
            hideFindBetterPhoto
            renderEvidencePopup={(link, onClose) => link && <ConnectionCard link={link} onClose={onClose} />}
          />
        </Suspense>
        {!!shown?.id && foundId !== shown.id && (
          <p role="status" className="pointer-events-none absolute inset-x-[12px] top-[12px] text-center text-sm text-slate-200">
            Finding connections for {shown.term}…
          </p>
        )}
        {!shown && (
          <p className="absolute inset-x-0 top-1/3 px-6 text-center text-slate-300">
            Play a song or look someone up to see who and what they are connected to.
          </p>
        )}
        {/* z-index: above the sheet that the map's node menu lays over everything (999998). */}
        {clicked && (
          <div
            role="status"
            data-guide="connection-details"
            className="absolute inset-x-[12px] bottom-[12px] z-[1000000] mx-auto max-w-[560px] rounded-xl border border-slate-500 bg-slate-900 p-3 pr-12 text-sm text-slate-100 shadow-lg"
          >
            <button
              type="button"
              aria-label="Close"
              onClick={() => setClicked(null)}
              className="absolute right-1 top-1 flex size-[40px] items-center justify-center text-lg text-slate-300 hover:text-white"
            >
              ×
            </button>
            <p className="font-semibold">{clicked.title}</p>
            {about && <p className="mt-1 line-clamp-3 leading-snug short:line-clamp-1" title={about}>{about}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              {clickedAction && (
                <button
                  type="button"
                  onClick={() => {
                    clickedAction.run()
                    setClicked(null)
                  }}
                  className="min-h-[36px] max-w-full truncate rounded-full bg-indigo-600 px-4 font-semibold text-white hover:bg-indigo-500"
                >
                  {clickedAction.label}
                </button>
              )}
              <a
                href={`https://en.wikipedia.org/${clicked.wikipedia_id
                  ? `?curid=${clicked.wikipedia_id}`
                  : `wiki/Special:Search?search=${encodeURIComponent(clicked.title)}`}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-300 underline hover:text-white"
              >
                Wikipedia ↗
              </a>
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
