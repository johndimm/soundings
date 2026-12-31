'use client'

import { Suspense } from 'react'
import dynamic from 'next/dynamic'

const PlayerClient = dynamic(() => import('./PlayerClient'), { ssr: false })

export default function PlayerClientWrapper({
  accessToken,
  guideDemo,
  youtubeOnly,
}: {
  accessToken: string
  guideDemo?: string | null
  youtubeOnly?: boolean
}) {
  return (
    <Suspense fallback={null}>
      <PlayerClient
        accessToken={accessToken}
        guideDemo={guideDemo}
        youtubeOnly={youtubeOnly}
      />
    </Suspense>
  )
}
