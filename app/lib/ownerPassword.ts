import { createHash, timingSafeEqual } from 'node:crypto'

const sha256 = (s: string) => createHash('sha256').update(s).digest()

/** The owner's pages need PLAYBACK_LOG_PASSWORD. With none configured, nobody can open them. */
export function hasOwnerPassword(req: Request): boolean {
  const password = process.env.PLAYBACK_LOG_PASSWORD
  if (!password) return false
  const given = req.headers.get('authorization') ?? ''
  return timingSafeEqual(sha256(given), sha256(`Bearer ${encodeURIComponent(password)}`))
}
