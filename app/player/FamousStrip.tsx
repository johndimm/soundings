import { useT } from '@/app/components/Language'
import { saveLimits } from '@/app/lib/limits'
import { VIEW_NAMES, VIEW_STEPS } from '@/app/lib/songFactNames'

/** In the order of VIEW_STEPS. The colors go from hot to cool as the songs get less known. */
const LOOKS = [
  { range: 'under 100K', line: 'bg-sky-400', chosen: 'bg-sky-300', about: 'Field recordings, chamber music, forgotten records. Some a delight, some hard going.' },
  { range: '100K–1M', line: 'bg-fuchsia-400', chosen: 'bg-fuchsia-300', about: 'Album tracks, jazz, country and house that fewer people find.' },
  { range: '1–10M', line: 'bg-rose-400', chosen: 'bg-rose-300', about: 'What fans of a style or a band play again and again.' },
  { range: '10–100M', line: 'bg-orange-400', chosen: 'bg-orange-300', about: 'Hits, and the famous songs of famous albums.' },
  { range: '100M+', line: 'bg-amber-300', chosen: 'bg-amber-300', about: 'Songs that someone, somewhere, is always playing.' },
]

/** Powers of ten where each step begins and ends. The outer two are open, but nearly every song is within these. */
const ENDS = [[2, 5], [5, 6], [6, 7], [7, 8], [8, 10]]
/** Where a number of views is along the strip, in percent from the left. The most watched come first. */
function placeOf(views: number, step: number) {
  const [from, to] = ENDS[step]
  const part = (Math.log10(views) - from) / (to - from)
  // Well inside its step, so that it can't seem to point at the next one.
  return ((VIEW_STEPS.length - step - Math.min(0.92, Math.max(0.08, part))) / VIEW_STEPS.length) * 100
}

/** Chooses songs by how often their videos have been watched, from famous to obscure. */
export default function FamousStrip({ chosen, counts, playing, playingViews, noNext }: {
  chosen: string[]
  /** Songs in the chosen channels, by step. */
  counts: Map<string, number>
  /** Step of the song that is playing. */
  playing?: string
  /** How often it has been watched. */
  playingViews?: number
  noNext?: boolean
}) {
  const t = useT()
  const most = Math.max(1, ...counts.values())
  const at = playing && playingViews ? placeOf(playingViews, VIEW_STEPS.indexOf(playing)) : null
  const about = chosen.length === 1 && LOOKS[VIEW_STEPS.indexOf(chosen[0])]?.about
  return (
    <div data-guide="famous" className="px-[12px] pb-2 pt-2">
      <div role="group" aria-label={t('How well known')} className="flex gap-[4px]">
        {[...VIEW_STEPS].reverse().map(step => {
          const i = VIEW_STEPS.indexOf(step)
          const on = chosen.includes(step)
          const count = counts.get(step) ?? 0
          return (
            <button
              key={step}
              type="button"
              aria-pressed={on}
              disabled={!count && !on}
              onClick={() => saveLimits({ views: VIEW_STEPS.filter(s => chosen.includes(s) !== (s === step)) })}
              title={t('{n} songs with {range} views on YouTube', { n: t.n(count), range: t(step) })}
              className={`group flex min-w-0 flex-1 flex-col text-center leading-tight ${step === playing ? '' : 'disabled:opacity-35'}`}
            >
              {/* A bar chart of the songs, standing on the names. */}
              <span className="flex h-[44px] shrink-0 flex-col justify-end">
                <span data-count className={`text-[11px] ${on ? 'font-semibold text-white' : 'text-zinc-300'}`}>
                  {t.n(count)}<span className="max-sm:hidden"> {t(count === 1 ? 'song' : 'songs')}</span>
                </span>
                <span aria-hidden data-bar className={`w-full rounded-t-sm ${LOOKS[i].line}`} style={{ height: count && Math.max(2, Math.round((28 * count) / most)) }} />
              </span>
              <span className={`flex min-h-[44px] w-full flex-1 flex-col items-center justify-center rounded-b-md px-[2px] py-[3px] ${
                on ? `${LOOKS[i].chosen} text-black` : 'bg-zinc-800 text-zinc-200 group-enabled:group-hover:bg-zinc-700'
              } ${step === playing ? 'ring-1 ring-inset ring-emerald-400' : ''}`}>
                <span className="text-xs font-semibold">
                  {step === playing && <span title={t('The song that is playing')} className={on ? '' : 'text-emerald-300'}>♪ </span>}
                  {t(VIEW_NAMES[i])}
                </span>
                <span className={`text-[11px] ${on ? 'text-zinc-800' : 'text-zinc-400'}`}>{t(LOOKS[i].range)}</span>
              </span>
            </button>
          )
        })}
      </div>
      {at !== null && (
        <div data-mark className="relative h-[18px] text-xs leading-[18px] text-emerald-300" title={t('The song that is playing')}>
          <span aria-hidden className="absolute top-[3px] -translate-x-1/2 border-x-[6px] border-b-[8px] border-x-transparent border-b-emerald-400" style={{ left: `${at}%` }} />
          {/* On the side with more room. */}
          <span className="absolute whitespace-nowrap" style={at < 50 ? { left: `calc(${at}% + 11px)` } : { right: `calc(${100 - at}% + 11px)` }}>
            ♪ {t.n(playingViews!)} {t(playingViews === 1 ? 'view' : 'views')}
          </span>
        </div>
      )}
      <p className="mt-1.5 text-xs text-zinc-300">
        {about ? <>{t(about)}{playing !== chosen[0] && !noNext && ` ${t('Press Next to hear one.')}`}</> : t('From the most watched on YouTube to the least. Choose as many as you like.')}
      </p>
    </div>
  )
}
