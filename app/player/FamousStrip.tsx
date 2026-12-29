import { saveLimits } from '@/app/lib/limits'
import { VIEW_NAMES, VIEW_STEPS } from '@/app/lib/songFactNames'

/** In the order of VIEW_STEPS. The colors go from hot to cool as the songs get less known. */
const LOOKS = [
  { range: 'under 100K', line: 'bg-sky-400', chosen: 'bg-sky-300', about: 'Field recordings, chamber music, forgotten records. Some gems, some hard going.' },
  { range: '100K–1M', line: 'bg-fuchsia-400', chosen: 'bg-fuchsia-300', about: 'Album tracks, jazz, country and house that fewer people find.' },
  { range: '1–10M', line: 'bg-rose-400', chosen: 'bg-rose-300', about: 'What fans of a style or a band play again and again.' },
  { range: '10–100M', line: 'bg-orange-400', chosen: 'bg-orange-300', about: 'Hits, and the famous songs of famous albums.' },
  { range: '100M+', line: 'bg-amber-300', chosen: 'bg-amber-300', about: 'Songs that someone, somewhere, is always playing.' },
]

/** Chooses songs by how often their videos have been watched, from famous to obscure. */
export default function FamousStrip({ chosen, counts, playing, noNext }: {
  chosen: string[]
  /** Songs in the chosen channels, by step. */
  counts: Map<string, number>
  /** Step of the song that is playing. */
  playing?: string
  noNext?: boolean
}) {
  const most = Math.max(1, ...counts.values())
  const about = chosen.length === 1 && LOOKS[VIEW_STEPS.indexOf(chosen[0])]?.about
  return (
    <div data-guide="famous" className="px-[12px] pb-2 pt-2">
      <div role="group" aria-label="How well known" className="flex gap-[4px]">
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
              // The other steps go off: they are for comparing, one after the other.
              onClick={() => saveLimits({ views: on && chosen.length === 1 ? [] : [step] })}
              title={`${count.toLocaleString()} songs with ${step} views on YouTube`}
              className="group flex min-w-0 flex-1 flex-col text-center leading-tight disabled:opacity-35"
            >
              {/* A bar chart of the songs, standing on the names. */}
              <span className="flex h-[44px] shrink-0 flex-col justify-end">
                <span data-count className={`text-[11px] ${on ? 'font-semibold text-white' : 'text-zinc-300'}`}>
                  {count.toLocaleString()}<span className="max-sm:hidden"> {count === 1 ? 'song' : 'songs'}</span>
                </span>
                <span aria-hidden data-bar className={`w-full rounded-t-sm ${LOOKS[i].line}`} style={{ height: count && Math.max(2, Math.round((28 * count) / most)) }} />
              </span>
              <span className={`flex min-h-[44px] w-full flex-1 flex-col items-center justify-center rounded-b-md px-[2px] py-[3px] ${
                on ? `${LOOKS[i].chosen} text-black` : 'bg-zinc-800 text-zinc-200 group-enabled:group-hover:bg-zinc-700'
              }`}>
                <span className="text-xs font-semibold">
                  {step === playing && <span title="The song that is playing">♪ </span>}
                  {VIEW_NAMES[i]}
                </span>
                <span className={`text-[11px] ${on ? 'text-zinc-800' : 'text-zinc-400'}`}>{LOOKS[i].range}</span>
              </span>
            </button>
          )
        })}
      </div>
      <p className="mt-1.5 text-xs text-zinc-300">
        {about ? <>{about}{playing !== chosen[0] && !noNext && ' Press Next to hear one.'}</> : 'From the most watched on YouTube to the least.'}
      </p>
    </div>
  )
}
