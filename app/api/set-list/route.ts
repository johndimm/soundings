import { getFullSetList } from '@/app/lib/sets'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const channelName = searchParams.get('channel')
  if (!channelName) {
    return Response.json({ error: 'channel param required' }, { status: 400 })
  }
  const data = getFullSetList(channelName)
  if (!data) {
    return Response.json({ error: 'no set for channel' }, { status: 404 })
  }
  return Response.json(data)
}
