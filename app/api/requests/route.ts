import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after } from 'next/server'
import { MAX_REQUEST_LENGTH, REQUEST_IDS_KEY, REQUESTS_KEY, type MusicRequest, type MyRequest } from '@/app/lib/musicRequests'
import { isKvConfigured, kvCount, kvHashGet, kvHashSet, kvHashValues } from '@/app/lib/kvStore'
import { hasOwnerPassword } from '@/app/lib/ownerPassword'
import { workOn } from '@/app/lib/requestBuilder.mjs'
import { getFullSetList, listSetSlugs } from '@/app/lib/sets'

/** Seconds. Finding a set goes on after the answer is sent, and usually takes less than a minute. */
export const maxDuration = 300

const PER_DEVICE = 5
const PER_ADDRESS = 15
const PER_DAY = 60
const TWO_DAYS = 2 * 24 * 60 * 60

const noStore = { 'Cache-Control': 'no-store' }
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: noStore })

const mine = ({ id, text, t, status, later, message, set }: MusicRequest): MyRequest => ({
  id, text, status, message, set,
  looking: status === 'waiting' && !later && Date.now() - t < maxDuration * 1000,
})

/** Makes the set right away. If that doesn't work out, the request waits for the morning job. */
async function findNow(id: string) {
  const songs = listSetSlugs().flatMap(slug => getFullSetList(slug)?.sets.flatMap(s => s.songs) ?? [])
  const groups = JSON.parse(readFileSync(join(process.cwd(), 'data', 'channel-groups.json'), 'utf8'))
  await workOn(id, songs, groups)
}

/** Ask for music. The same words as an earlier request give that request back. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const text = typeof b?.text === 'string' ? b.text.replace(/\s+/g, ' ').trim() : ''
  if (text.length < 2 || text.length > MAX_REQUEST_LENGTH) return fail(400, 'Please write a few words about the music.')
  const device = typeof b?.device === 'string' && /^\w{1,12}$/.test(b.device) ? b.device : 'unknown'

  const words = text.normalize('NFKC').toLowerCase()
  const known = await kvHashGet<string>(REQUEST_IDS_KEY, [words])
  if (!known) return fail(503, 'Requests can’t be saved right now. Please try again later.')
  if (known[0]) {
    const [earlier] = (await kvHashGet<MusicRequest>(REQUESTS_KEY, [known[0]])) ?? []
    if (earlier) return Response.json(mine(earlier), { headers: noStore })
  }

  const day = new Date().toISOString().slice(0, 10)
  const address = createHash('sha256')
    .update(`${day} ${req.headers.get('x-forwarded-for')?.split(',')[0] ?? ''}`)
    .digest('hex')
    .slice(0, 16)
  const counts = await kvCount(
    [`earprint:requests:${day}:d:${device}`, `earprint:requests:${day}:a:${address}`, `earprint:requests:${day}`],
    TWO_DAYS,
  )
  if (!counts) return fail(503, 'Requests can’t be saved right now. Please try again later.')
  if (counts[0] > PER_DEVICE || counts[1] > PER_ADDRESS) return fail(429, 'That’s all for today. You can ask for more tomorrow.')
  if (counts[2] > PER_DAY) return fail(429, 'We have a full day of requests already. Please ask again tomorrow.')

  const request: MusicRequest = { id: randomUUID(), text, t: Date.now(), device, status: 'waiting', later: isKvConfigured() ? undefined : true }
  if (!(await kvHashSet(REQUESTS_KEY, request.id, request))) return fail(503, 'Requests can’t be saved right now. Please try again later.')
  await kvHashSet(REQUEST_IDS_KEY, words, request.id)
  if (!request.later) after(() => findNow(request.id).catch(e => console.error('[requests]', request.id, e)))
  return Response.json(mine(request), { headers: noStore })
}

/** `?ids=` gives those requests to whoever knows their ids. Without it, the owner gets all of them. */
export async function GET(req: Request) {
  const ids = new URL(req.url).searchParams.get('ids')
  if (ids !== null) {
    const found = await kvHashGet<MusicRequest>(REQUESTS_KEY, ids.split(',').filter(id => /^[\w-]{36}$/.test(id)).slice(0, 50))
    if (!found) return fail(503, 'unavailable')
    return Response.json(found.filter(r => r !== null).map(mine), { headers: noStore })
  }
  if (!hasOwnerPassword(req)) return fail(401, 'password required')
  const all = await kvHashValues<MusicRequest>(REQUESTS_KEY)
  if (!all) return fail(503, 'unavailable')
  return Response.json(all.sort((a, b) => b.t - a.t), { headers: noStore })
}

/** The owner's decision on a finished set. It can be changed until the morning job adds the set. */
export async function PATCH(req: Request) {
  if (!hasOwnerPassword(req)) return fail(401, 'password required')
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (typeof b?.id !== 'string' || !['add', 'decline', null].includes(b.decision as string | null)) return fail(400, 'bad request')
  const [request] = (await kvHashGet<MusicRequest>(REQUESTS_KEY, [b.id])) ?? []
  if (!request?.set || request.status !== 'ready') return fail(409, 'This set can’t be changed any more.')

  request.decision = (b.decision as 'add' | 'decline' | null) ?? undefined
  if (b.decision === 'add') {
    const channel = typeof b.channel === 'string' ? b.channel.trim().slice(0, 40) : ''
    if (!/[a-z0-9]/i.test(channel) || typeof b.group !== 'string') return fail(400, 'Choose a channel.')
    request.channel = channel
    request.group = b.group
    request.leaveOut = Array.isArray(b.leaveOut) ? b.leaveOut.filter(id => typeof id === 'string') : []
  }
  if (!(await kvHashSet(REQUESTS_KEY, request.id, request))) return fail(503, 'unavailable')
  return Response.json(request, { headers: noStore })
}
