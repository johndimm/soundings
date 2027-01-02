'use client'

import { memo, useMemo } from 'react'
import FilterPanel from '@/app/components/filterpanel/FilterPanel'
import { chooseAll, clearLimits, describeLimits, fitsLimits, readLimits, saveLimits } from '@/app/lib/limits'
import { LOVED_STEPS, MOVES, PICTURES } from '@/app/lib/songFactNames'
import { useT } from '@/app/components/Language'
import { ownViews, useMyChannels } from '@/app/lib/myChannels'
import FamousStrip from './FamousStrip'
import { useFitting } from './useFitting'

const FIELDS = [
  { title: 'Mine', field: 'favorite' as const, onChoose: (favorite: string[]) => saveLimits({ favorite }) },
  { title: 'How loved', field: 'loved' as const, values: LOVED_STEPS.toReversed(), onChoose: (loved: string[]) => saveLimits({ loved }) },
  { title: 'On a published list', field: 'honors' as const, isList: true, onChoose: (honors: string[]) => saveLimits({ honors }) },
  { title: 'Video', field: 'video' as const, onChoose: (video: string[]) => saveLimits({ video }) },
  { title: 'Picture', field: 'moves' as const, values: Object.values(MOVES), onChoose: (moves: string[]) => saveLimits({ moves }) },
  { title: 'Sharpness', field: 'picture' as const, values: Object.values(PICTURES), onChoose: (picture: string[]) => saveLimits({ picture }) },
]
const nothing = () => {}

/** Years and quality, for the songs the player picks, for Browse and for the map, where this is. Counts are for the chosen channels. */
export default memo(function LimitsPanel({ channelNames, playingId, onClose }: {
  /** Joined with line breaks, so that the same channels are the same prop. */
  channelNames: string
  /** YouTube id of the song that is playing. */
  playingId?: string
  /** Slides it off the screen. */
  onClose: () => void
}) {
  const t = useT()
  const { catalog, songs, fitting, limits, favorites } = useFitting(channelNames)
  const chosen = describeLimits(limits, t)
  const mine = useMyChannels()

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

  if (songs.length === 0) return null
  const names = channelNames.split('\n')
  const withOwn = mine.filter(c => names.includes(c.name) && ownViews(c)).map(c => c.name)

  return (
    <div data-guide="limits" className="fp_dark fp_wide rounded-2xl border border-zinc-800 bg-zinc-950 text-sm text-zinc-200">
      <div className="flex min-h-[36px] items-center">
        <button
          type="button"
          onClick={onClose}
          aria-expanded
          title={t('Slide off the screen')}
          className="group flex min-h-[36px] min-w-0 flex-1 items-center justify-between gap-2 px-[16px] py-1.5 text-left"
        >
          <span className="min-w-0">
            <span className="font-semibold">{t('Views')}</span>{' '}
            <span className="text-zinc-400">
              {!chosen ? t('any') : `${chosen} ${t('({some} of {all} songs)', { some: t.n(fitting), all: t.n(songs.length) })}`}
            </span>
          </span>
          <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full border border-zinc-500 bg-zinc-700 text-white group-hover:bg-zinc-600">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="size-4 rotate-90">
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
      {chosen && fitting === 0 && (
        <p className="px-[16px] pb-2 text-zinc-300">{t('No song in these channels fits, so all of them can play.')}</p>
      )}
      {!names.includes('All') && (
        <p className="px-[16px] text-zinc-400">
          {t('Showing choices for {channels}.', { channels: names.length > 2 ? t('{n} channels', { n: names.length }) : names.map(n => t(n)).join(t(' and ')) })}{' '}
          <button type="button" onClick={chooseAll} className="min-h-[32px] text-zinc-200 underline hover:text-white" title={t('Selects All. The song that is playing carries on.')}>
            {t('See all choices')}
          </button>
        </p>
      )}
      {withOwn.length > 0 && (
        <p className="px-[16px] pb-1 text-amber-300">{t('{channel} has Views of its own. These don’t change it.', { channel: withOwn.join(t(' and ')) })}</p>
      )}
      <FamousStrip chosen={limits.views} counts={counts} playing={playing?.views} playingViews={playing?.count} />
      <div className="border-t border-zinc-800 px-[12px] pb-2">
        <FilterPanel
          // Starts again from the saved limits when the songs change or the limits were cleared.
          key={`${channelNames}|${views}|${limits.cleared}|${favorites.size}`}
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
      </div>
    </div>
  )
})

function chosenQuality() {
  const { favorite, honors, video, loved, moves, picture } = readLimits()
  return { favorite, honors, video, loved, moves, picture }
}
