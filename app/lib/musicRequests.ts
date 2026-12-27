import type { SetSong } from '@/app/lib/sets'

/** Also read and written by requestBuilder.mjs, which turns requests into sets. */
export const REQUESTS_KEY = 'earprint:requests:v1'
/** Normalized request text → request id, so the same request is only built once. */
export const REQUEST_IDS_KEY = 'earprint:request-ids:v1'

export const MAX_REQUEST_LENGTH = 200

export type RequestedSet = { title: string; description: string; flow: string; songs: SetSong[] }

export type MusicRequest = {
  id: string
  text: string
  /** Epoch ms */
  t: number
  device: string
  /** waiting: being worked on, or for the morning job if `later`. nothing: no set could be made, see `message`. added: in the collection. */
  status: 'waiting' | 'ready' | 'nothing' | 'added'
  /** It couldn't be finished right away, so the morning job tries again. */
  later?: boolean
  message?: string
  set?: RequestedSet
  /** Where the set belongs: the model's suggestion until the owner decides. */
  channel?: string
  group?: string
  decision?: 'add' | 'decline'
  /** Songs the owner left out when adding the set. */
  leaveOut?: string[]
}

/** What the person who asked gets to see. The owner's decision isn't part of it. */
export type MyRequest = Pick<MusicRequest, 'id' | 'text' | 'status' | 'message' | 'set'> & {
  /** Being worked on right now. */
  looking: boolean
}

const MINE_KEY = 'earprint-my-requests'

export function readMyRequestIds(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]')
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string').slice(0, 50) : []
  } catch {
    return []
  }
}

export function rememberMyRequest(id: string) {
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify([id, ...readMyRequestIds().filter(x => x !== id)]))
  } catch {}
}

export async function loadMyRequests(): Promise<MyRequest[]> {
  const ids = readMyRequestIds()
  if (!ids.length) return []
  const r = await fetch(`/api/requests?ids=${ids.join(',')}`)
  if (!r.ok) throw new Error(`requests ${r.status}`)
  return r.json()
}
