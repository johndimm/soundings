'use client'

import dynamic from 'next/dynamic'
import AppHeader from '@/app/components/AppHeader'

const ConnectionsMap = dynamic(() => import('./ConnectionsMap'), { ssr: false })

/** The backup of the Connections page, for what our own collection doesn't know. */
export default function AiConnectionsPage() {
  return (
    <div className="flex h-dvh flex-col bg-slate-950">
      <AppHeader />
      <div className="min-h-0 flex-1">
        <ConnectionsMap />
      </div>
    </div>
  )
}
