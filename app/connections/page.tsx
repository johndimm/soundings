'use client'

import dynamic from 'next/dynamic'
import AppHeader from '@/app/components/AppHeader'

// It starts from the song that is playing, which only the browser knows.
const CollabMap = dynamic(() => import('@/app/collab/CollabMap'), {
  ssr: false,
  loading: () => <p className="p-4 text-sm text-slate-300">Loading…</p>,
})

/** Who made which song with whom, from our own collection, so it costs nothing. */
export default function ConnectionsPage() {
  return (
    <div className="flex h-dvh flex-col bg-slate-900">
      <AppHeader />
      <div className="min-h-0 flex-1">
        <CollabMap />
      </div>
    </div>
  )
}
