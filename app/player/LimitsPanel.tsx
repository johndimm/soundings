'use client'

import { memo, useEffect, useMemo, useState } from 'react'
import { usePathname } from 'next/navigation'
import FilterPanel from '@/app/components/filterpanel/FilterPanel'
import { MY_SETS, loadBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'
import {
  FAVORITE, clearLimits, describeLimits, fitsLimits, readLimits, saveLimits, useFavorites, useLimits,
} from '@/app/lib/limits'
import { LOVED_STEPS, MOVES, PICTURES } from '@/app/lib/songFactNames'
import { useT } from '@/app/components/Language'
import FamousStrip from './FamousStrip'

const FIELDS = [
  { title: 'Mine', field: 'favorite' as const, onChoose: (favorite: string[]) => saveLimits({ favorite }) },
  { title: 'How loved', field: 'loved' as const, values: LOVED_STEPS.toReversed(), onChoose: (loved: string[]) => saveLimits({ loved }) },
  { title: 'On a published list', field: 'honors' as const, isList: true, onChoose: (honors: string[]) => saveLimits({ honors }) },
  { title: 'Video', field: 'video' as const, onChoose: (video: string[]) => saveLimits({ video }) },
  { title: 'Picture', field: 'moves' as const, values: Object.values(MOVES), onChoose: (moves: string[]) => saveLimits({ moves }) },
  { title: 'Sharpness', field: 'picture' as const, values: Object.values(PICTURES), onChoose: (picture: string[]) => saveLimits({ picture }) },
]
const nothing = () => {}

/** Years and quality, for the songs the player picks and for Browse. Counts are for the chosen channels. */
export default memo(function LimitsPanel({ channelNames, playingId, onChooseAll, onClose, slides }: {
  /** Joined with line breaks, so that the same channels are the same prop. */
  channelNames: string
  /** YouTube id of the song that is playing. */
  playingId?: string
  /** Chooses the All channel for the next song. */
  onChooseAll?: () => void
  /** Away from the player, where it closes altogether and there is no Next to press. */
  onClose?: () => void
  /** On the map, where closing it slides it off the screen. */
  slides?: boolean
}) {
  const t = useT()
  const pathname = usePathname()
  const [catalog, setCatalog] = useState<FlatSong[]>([])
  const [unfolded, setOpen] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches)
  const open = unfolded || Boolean(onClose)
  const limits = useLimits()
  const favorites = useFavorites()
  const chosen = describeLimits(limits, t)

  useEffect(() => {
    loadBrowseCatalog().then(setCatalog).catch(() => {})
  }, [])

  const songs = useMemo(() => {
    const names = channelNames.split('\n')
    const here = catalog.filter(s => s.videoId && s.channel !== MY_SETS && (names.includes('All') || names.includes(s.channel)))
    return [...new Map(here.map(s => [s.videoId, { ...s, favorite: favorites.has(s.videoId!) ? FAVORITE : '' }])).values()]
  }, [catalog, channelNames, favorites])
  const fitting = useMemo(() => songs.filter(s => fitsLimits(s, limits, favorites)).length, [songs, limits, favorites])

  /** Songs the strip can choose from, given everything else that is chosen. */
  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of songs) if (s.views && fitsLimits(s, { ...limits, views: [] }, favorites)) map.set(s.views, (map.get(s.views) ?? 0) + 1)
    return map
  }, [songs, limits, favorites])
  /** The counts beside the other choices are for the chosen part of the strip. */
  const views = limits.views.join()
  const inStrip = useMemo(() => {
    const some = songs.map(s => !views || views.split(',').includes(s.views ?? ''))
    return some.includes(true) ? some : undefined
  }, [songs, views])
  const playing = useMemo(() => {
    const same = catalog.filter(s => playingId && s.videoId === playingId)
    // The earliest year, as beside the song: a later one is usually a reissue.
    const years = same.map(s => Number(s.year)).filter(Boolean)
    return same.length ? { views: same[0].views, count: same[0].viewCount, year: years.length ? Math.min(...years) : undefined } : undefined
  }, [catalog, playingId])

  // A lone choice that every song in these channels shares would look like a filter that can't be turned off.
  const { fields, years } = useMemo(() => {
    const now = readLimits()
    const differ = (field: keyof (typeof songs)[number]) => new Set(songs.map(s => s[field] ?? '')).size > 1
    return {
      fields: FIELDS.filter(({ field }) => now[field].length > 0 || differ(field)).map(f => ({ ...f, showEmpty: true, translated: true })),
      years: now.low !== null || now.high !== null || differ('year'),
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- not on every tick, only when the controls start over
  }, [songs, limits.cleared])

  const leavesOut = useMemo(() => FIELDS.some(({ field }) => {
    if (field === 'favorite') return false
    const here = new Set(songs.map(s => s[field]))
    return catalog.some(s => s.videoId && s[field] && !here.has(s[field]))
  }), [catalog, songs])

  if (songs.length === 0) return null
  const names = channelNames.split('\n')

  return (
    <div data-guide="limits" className="fp_dark fp_wide rounded-2xl border border-zinc-800 bg-zinc-950 text-sm text-zinc-200">
      <div className="flex min-h-[36px] items-center">
        <button
          type="button"
          onClick={onClose ?? (() => setOpen(o => !o))}
          aria-expanded={open}
          title={slides ? t('Slide off the screen') : undefined}
          className="group flex min-h-[36px] min-w-0 flex-1 items-center justify-between gap-2 px-[16px] py-1.5 text-left"
        >
          <span className="min-w-0">
            <span className="font-semibold">{t('Views')}</span>{' '}
            <span className="text-zinc-400">
              {!chosen ? t('any') : `${chosen} ${t('({some} of {all} songs)', { some: t.n(fitting), all: t.n(songs.length) })}`}
            </span>
          </span>
          <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full border border-zinc-500 bg-zinc-700 text-white group-hover:bg-zinc-600">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={`size-4 ${slides ? 'rotate-90' : open ? 'rotate-180' : ''}`}>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </span>
        </button>
        {chosen && (
          <button type="button" onClick={clearLimits} className="min-h-[36px] shrink-0 pl-1 pr-[16px] text-zinc-300 underline hover:text-white">
            {t('Clear')}
          </button>
        )}
      </div>
      {chosen && fitting === 0 && !onClose && (
        <p className="px-[16px] pb-2 text-zinc-300">{t('No song in these channels fits, so all of them can play.')}</p>
      )}
      <FamousStrip chosen={limits.views} counts={counts} playing={playing?.views} playingViews={playing?.count} noNext={Boolean(onClose)} />
      {open && (
        <div className="border-t border-zinc-800 px-[12px] pb-2">
          <FilterPanel
            // Starts again from the saved limits when the songs change or the limits were cleared.
            // So do they on coming back from the map, which has these controls too.
            key={`${channelNames}|${views}|${limits.cleared}|${favorites.size}|${pathname}`}
            originalArray={songs}
            translate={t}
            only={inStrip}
            callback={nothing}
            rangeField={!years ? undefined : {
              title: 'Year', field: 'year', from: 1920, mark: playing?.year,
              initial: [readLimits().low, readLimits().high],
              onChoose: (low, high) => saveLimits({ low, high }),
            }}
            filterFields={fields}
            initialSelections={chosenQuality()}
          />
          {fields.length === 0 && !years && (
            <p className="px-[4px] py-1 text-zinc-400">{t('The songs here are too alike to narrow down.')}</p>
          )}
          {leavesOut && onChooseAll && (
            <p className="flex flex-wrap items-center gap-x-2 px-[4px] pt-1 text-zinc-400">
              {t('Showing choices for {channels}.', { channels: names.length > 2 ? t('{n} channels', { n: names.length }) : names.map(n => t(n)).join(t(' and ')) })}
              <button type="button" onClick={onChooseAll} className="min-h-[32px] text-zinc-200 underline hover:text-white" title={t('Selects All. The song that is playing carries on.')}>
                {t('See all choices')}
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  )
})

function chosenQuality() {
  const { favorite, honors, video, loved, moves, picture } = readLimits()
  return { favorite, honors, video, loved, moves, picture }
}
