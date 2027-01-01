import { useT } from '@/app/components/Language'
import { toggleFavorite } from '@/app/lib/limits'

/** Adds a song to the favorites or takes it out. What is playing carries on. */
export default function Heart({ videoId, on, onToggle, className = '' }: { videoId: string; on: boolean; onToggle?: () => void; className?: string }) {
  const t = useT()
  return (
    <button
      type="button"
      onClick={e => {
        e.stopPropagation() // the row it is in plays the song
        onToggle?.()
        toggleFavorite(videoId)
      }}
      aria-pressed={on}
      title={t(on ? 'Remove from my favorites' : 'Add to my favorites')}
      aria-label={t('My favorite')}
      className={`flex shrink-0 items-center justify-center leading-none ${className}`}
    >
      {on ? '♥' : '♡'}
    </button>
  )
}
