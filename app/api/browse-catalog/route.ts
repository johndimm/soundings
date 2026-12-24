import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'

const SETS_DIR = join(process.cwd(), 'data', 'sets')

export async function GET() {
  try {
    const files = readdirSync(SETS_DIR).filter(f => f.endsWith('.json')).sort()
    const categories = files.map(f => {
      const data = JSON.parse(readFileSync(join(SETS_DIR, f), 'utf8'))
      return {
        category: data.category,
        slug: data.slug,
        sets: data.sets.map((s: { title: string; description: string; songs: unknown[] }) => ({
          title: s.title,
          description: s.description,
          songs: s.songs,
        })),
      }
    })
    return Response.json(categories)
  } catch {
    return Response.json([], { status: 500 })
  }
}
