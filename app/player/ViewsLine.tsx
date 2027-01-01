'use client'

import Link from 'next/link'
import { memo } from 'react'
import { useT } from '@/app/components/Language'
import { askPage } from '@/app/lib/ask'
import { clearLimits, describeLimits, useLimits } from '@/app/lib/limits'
import { useFitting } from './useFitting'

/** What is chosen under Views, in one line. The controls themselves are on the map, where you see what they do. */
function ViewsLine({ children, warning, className = '' }: { children?: React.ReactNode; warning?: string; className?: string }) {
  const t = useT()
  const chosen = describeLimits(useLimits(), t)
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
  if (!songs.length) return null
  return (
    <ViewsLine
      className="rounded-2xl border border-zinc-800 bg-zinc-950 py-0.5 pl-[16px] pr-[8px] text-sm"
      warning={fitting ? undefined : t('No song in these channels fits, so all of them can play.')}
    >
      <span className="text-zinc-400"> {t('({some} of {all} songs)', { some: t.n(fitting), all: t.n(songs.length) })}</span>
    </ViewsLine>
  )
})
