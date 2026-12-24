import { isVideoGone } from '@/app/lib/youtubeVideoGone'

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id')?.trim() ?? ''
  if (!/^[\w-]{11}$/.test(id)) return Response.json({ error: 'bad id' }, { status: 400 })
  return Response.json({ gone: await isVideoGone(id) })
}
