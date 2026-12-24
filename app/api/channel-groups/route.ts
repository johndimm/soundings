import { readFileSync } from 'fs'
import { join } from 'path'

const GROUPS_FILE = join(process.cwd(), 'data', 'channel-groups.json')

export async function GET() {
  try {
    const data = JSON.parse(readFileSync(GROUPS_FILE, 'utf8'))
    return Response.json(data)
  } catch {
    return Response.json({}, { status: 500 })
  }
}
