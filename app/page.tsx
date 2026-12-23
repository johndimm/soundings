import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { YOUTUBE_MODE_COOKIE } from '@/app/api/auth/youtube/route'

export default async function Home() {
  const cookieStore = await cookies()
  const youtubeMode = cookieStore.get(YOUTUBE_MODE_COOKIE)?.value === '1'
  const hasSpotify = cookieStore.has('spotify_access_token')

  if (youtubeMode || !hasSpotify) {
    redirect('/api/auth/youtube')
  } else {
    redirect('/api/auth/spotify')
  }
}
