/**
 * Minimal Redis REST (Upstash-compatible) client with an in-memory fallback.
 *
 * The legacy **Vercel KV** product is retired; provision a compatible store from the
 * [Vercel Marketplace](https://vercel.com/marketplace) (e.g. Upstash Redis) and set
 * either `KV_REST_API_URL` + `KV_REST_API_TOKEN`, or Upstash’s
 * `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (both pairs are supported).
 *
 * Local dev without those env vars: falls back to a process-local `Map`. Values
 * survive until the dev server restarts, which is good enough for testing share
 * links on one machine.
 *
 * We do not depend on `@vercel/kv` — the REST API is trivial to call directly
 * and keeps the bundle small. Used by `app/api/share/route.ts`.
 */

const DEFAULT_TTL_SEC = 60 * 60 * 24 * 90 // 90 days

function getKvConfig(): { url: string; token: string } | null {
  const url =
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ''
  const token =
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ''
  if (!url || !token) return null
  return { url: url.replace(/\/+$/, ''), token }
}

/**
 * Process-local fallback for `next dev`. Expiry is tracked explicitly so keys
 * time out even without Redis. Survives only until the server restarts.
 */
type MemEntry = { value: string; expiresAt: number }
const memStore: Map<string, MemEntry> = new Map()

function memSet(key: string, value: string, ttlSeconds: number) {
  const expiresAt = ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : Number.POSITIVE_INFINITY
  memStore.set(key, { value, expiresAt })
}

function memGet(key: string): string | null {
  const entry = memStore.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    memStore.delete(key)
    return null
  }
  return entry.value
}

/** True when Redis REST env vars are set; false while using the in-memory fallback. */
export function isKvConfigured(): boolean {
  return getKvConfig() !== null
}

/**
 * Store a JSON-serialisable value under `key`. Returns true on success.
 *
 * Upstash REST accepts commands as a JSON array in the body. The JSON-array
 * form keeps binary-safe values (arbitrary strings, including slashes and
 * spaces) clean, so we use it.
 */
export async function kvSet(
  key: string,
  value: unknown,
  ttlSeconds: number = DEFAULT_TTL_SEC
): Promise<boolean> {
  const serialized = JSON.stringify(value)
  const cfg = getKvConfig()
  if (!cfg) {
    memSet(key, serialized, ttlSeconds)
    return true
  }
  const cmd: (string | number)[] = ['SET', key, serialized]
  if (ttlSeconds > 0) cmd.push('EX', ttlSeconds)
  try {
    const r = await fetch(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([cmd]),
      cache: 'no-store',
    })
    if (!r.ok) {
      console.warn('[kv] SET failed', r.status, await r.text().catch(() => ''))
      return false
    }
    return true
  } catch (e) {
    console.warn('[kv] SET threw', e)
    return false
  }
}

/** Fetch a previously-stored JSON value, or null when missing. */
export async function kvGet<T = unknown>(key: string): Promise<T | null> {
  const cfg = getKvConfig()
  if (!cfg) {
    const raw = memGet(key)
    if (raw == null) return null
    try {
      return JSON.parse(raw) as T
    } catch {
      return raw as unknown as T
    }
  }
  try {
    const r = await fetch(`${cfg.url}/get/${encodeURIComponent(key)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: 'no-store',
    })
    if (!r.ok) {
      if (r.status === 404) return null
      console.warn('[kv] GET failed', r.status)
      return null
    }
    const body = (await r.json()) as { result?: string | null }
    const raw = body?.result
    if (raw == null) return null
    try {
      return JSON.parse(raw) as T
    } catch {
      // Legacy non-JSON value — return the raw string.
      return raw as unknown as T
    }
  } catch (e) {
    console.warn('[kv] GET threw', e)
    return null
  }
}

const memLists: Map<string, string[]> = new Map()

async function kvPipeline(cmds: (string | number)[][]): Promise<{ result?: unknown }[] | null> {
  const cfg = getKvConfig()
  if (!cfg) return null
  try {
    const r = await fetch(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmds),
      cache: 'no-store',
    })
    if (!r.ok) {
      console.warn('[kv] pipeline failed', r.status)
      return null
    }
    return (await r.json()) as { result?: unknown }[]
  } catch (e) {
    console.warn('[kv] pipeline threw', e)
    return null
  }
}

/** Prepend a JSON value to a list, keeping only the newest `maxEntries`. */
export async function kvListPush(key: string, value: unknown, maxEntries: number): Promise<boolean> {
  const serialized = JSON.stringify(value)
  if (!isKvConfigured()) {
    memLists.set(key, [serialized, ...(memLists.get(key) ?? [])].slice(0, maxEntries))
    return true
  }
  return (await kvPipeline([['LPUSH', key, serialized], ['LTRIM', key, 0, maxEntries - 1]])) !== null
}

/** Newest-first list contents, or null when the store can't be reached. */
export async function kvListRange<T>(key: string, maxEntries: number): Promise<T[] | null> {
  const raw = isKvConfigured()
    ? ((await kvPipeline([['LRANGE', key, 0, maxEntries - 1]]))?.[0]?.result as string[] | undefined)
    : (memLists.get(key) ?? [])
  return raw ? raw.map(s => JSON.parse(s) as T) : null
}

const memHashes: Map<string, Map<string, string>> = new Map()

function memHash(key: string) {
  if (!memHashes.has(key)) memHashes.set(key, new Map())
  return memHashes.get(key)!
}

/** Set one field of a hash. With `onlyIfNew`, false means the field was already there (or the store can't be reached). */
export async function kvHashSet(key: string, field: string, value: unknown, onlyIfNew = false): Promise<boolean> {
  const serialized = JSON.stringify(value)
  if (!isKvConfigured()) {
    if (onlyIfNew && memHash(key).has(field)) return false
    memHash(key).set(field, serialized)
    return true
  }
  const r = await kvPipeline([[onlyIfNew ? 'HSETNX' : 'HSET', key, field, serialized]])
  return r !== null && (!onlyIfNew || r[0]?.result === 1)
}

/** The given fields of a hash, null for each one missing. Null as a whole when the store can't be reached. */
export async function kvHashGet<T>(key: string, fields: string[]): Promise<(T | null)[] | null> {
  if (!fields.length) return []
  const raw = isKvConfigured()
    ? ((await kvPipeline([['HMGET', key, ...fields]]))?.[0]?.result as (string | null)[] | undefined)
    : fields.map(f => memHash(key).get(f) ?? null)
  return raw ? raw.map(s => (s == null ? null : (JSON.parse(s) as T))) : null
}

/** Every value in a hash, or null when the store can't be reached. */
export async function kvHashValues<T>(key: string): Promise<T[] | null> {
  const raw = isKvConfigured()
    ? ((await kvPipeline([['HVALS', key]]))?.[0]?.result as string[] | undefined)
    : [...memHash(key).values()]
  return raw ? raw.map(s => JSON.parse(s) as T) : null
}

/** Add one to each counter and return the new counts, or null when the store can't be reached. */
export async function kvCount(keys: string[], ttlSeconds: number): Promise<number[] | null> {
  if (!isKvConfigured()) {
    return keys.map(k => {
      const n = Number(memGet(k) ?? 0) + 1
      memSet(k, String(n), ttlSeconds)
      return n
    })
  }
  const r = await kvPipeline(keys.flatMap(k => [['INCR', k], ['EXPIRE', k, ttlSeconds]]))
  return r ? keys.map((_, i) => Number(r[i * 2]?.result)) : null
}
