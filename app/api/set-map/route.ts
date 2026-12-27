import { readFileSync } from 'fs'
import { join } from 'path'

const FILE = join(process.cwd(), 'data', 'set-map.json')

type Placed = { x: number; y: number; near: string[]; picture: string; ratings: number[] }

/** Where each set goes on the Map page, by "channel-slug/set title". Made by scripts/build-set-map.mjs. */
export async function GET() {
  try {
    const { sets } = JSON.parse(readFileSync(FILE, 'utf8')) as { sets: Record<string, Placed> }
    return Response.json(Object.entries(sets).map(([key, { x, y, near, picture }]) => ({ key, x, y, near, picture })))
  } catch {
    return Response.json([], { status: 500 })
  }
}
