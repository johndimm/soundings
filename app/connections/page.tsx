'use client'

import dynamic from 'next/dynamic'
import AppHeader from '@/app/components/AppHeader'

// It starts from the song that is playing, which only the browser knows.
const ConnectionsMap = dynamic(() => import('./ConnectionsMap'), { ssr: false })

export default function ConnectionsPage() {
  return (
    <div className="flex h-dvh flex-col bg-slate-950">
      <AppHeader />
      <div className="min-h-0 flex-1">
        <ConnectionsMap />
      </div>
    </div>
  )
}
