'use client'

import Link from 'next/link'
import { memo } from 'react'
import { useT } from '@/app/components/Language'
import { askPage } from '@/app/lib/ask'
import { ownViews, useMyChannels } from '@/app/lib/myChannels'
import { clearLimits, describeLimits, useLimits, type Limits } from '@/app/lib/limits'
import { useFitting } from './useFitting'

/** What is chosen under Views, in one line. The controls themselves are on the map, where you see what they do. */
function ViewsLine({ children, warning, own, className = '' }: {
  children?: React.ReactNode
  warning?: string
  /** The Views of a channel that has its own, instead of the ones chosen here. */
  own?: { name: string; limits: Limits }
  className?: string
}) {
  const t = useT()
  const chosen = describeLimits(useLimits(), t)
  if (own) {
    return (
      <p data-guide="views-line" className={`${className} flex min-h-[36px] items-center`}>
        <span>
          <span className="font-semibold text-zinc-200">{t('Views')}</span>{' '}
          <span className="text-amber-300">{describeLimits(own.limits, t)}</span>{' '}
          <span className="text-zinc-400">{t('(set in {channel})', { channel: own.name })}</span>
        </span>
      </p>
    )
  }
  return (
    <div data-guide="views-line" className={className}>
      <div className="flex items-center gap-x-1">
        <p className="min-w-0 flex-1 py-1">
          <span className="font-semibold text-zinc-200">{t('Views')}</span>{' '}
          {chosen ? <span className="text-amber-300">{chosen}</span> : <span className="text-zinc-400">{t('any')}</span>}
          {chosen && children}
        </p>
        <Link
          href="/map"
          onClick={() => askPage('/map', { views: 'open' })}
          title={t('Years, views and other limits, for Browse, Player and Map')}
          className="flex min-h-[36px] shrink-0 items-center px-2 text-zinc-200 underline hover:text-white"
        >
          {t('Change')}
        </Link>
        {chosen && (
          <button type="button" onClick={clearLimits} className="min-h-[36px] shrink-0 px-2 text-zinc-200 underline hover:text-white">
            {t('Clear')}
          </button>
        )}
      </div>
      {chosen && warning && <p className="pb-2 text-zinc-300">{warning}</p>}
    </div>
  )
}
export default ViewsLine

/** The same in the player, with how many songs of the chosen channels are left. */
export const PlayerViewsLine = memo(function PlayerViewsLine({ channelNames }: { channelNames: string }) {
  const t = useT()
  const { songs, fitting } = useFitting(channelNames)
  const mine = useMyChannels()
  if (!songs.length) return null
  const names = channelNames.split('\n')
  const only = names.length === 1 ? mine.find(c => c.name === names[0]) : undefined
  const views = only && ownViews(only)
  return (
    <ViewsLine
      own={only && views ? { name: only.name, limits: views } : undefined}
      className="rounded-2xl border border-zinc-800 bg-zinc-950 py-0.5 pl-[16px] pr-[8px] text-sm"
      warning={fitting ? undefined : t('No song in these channels fits, so all of them can play.')}
    >
      <span className="text-zinc-400"> {t('({some} of {all} songs)', { some: t.n(fitting), all: t.n(songs.length) })}</span>
    </ViewsLine>
  )
})
