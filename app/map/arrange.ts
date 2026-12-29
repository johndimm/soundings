/** Room for a picture with its title below, as in scripts/build-set-map.mjs. */
const [GAP_X, GAP_Y] = [1.12, 1.3]

type Spot = { x: number; y: number }

/**
 * Closes the gaps when only some of the sets are shown: everything moves toward the middle in proportion,
 * then pictures that overlap push each other apart. Sets keep their neighbours.
 */
export function arrange<T extends Spot>(places: T[], total: number): T[] {
  const n = places.length
  if (n === total || n === 0) return places
  const mid = (v: number[]) => v.reduce((a, b) => a + b, 0) / n
  const [cx, cy] = [mid(places.map(p => p.x)), mid(places.map(p => p.y))]
  const shrink = Math.sqrt(n / total)
  const spots = places.map(p => ({ x: cx + (p.x - cx) * shrink, y: cy + (p.y - cy) * shrink }))
  for (let round = 0; round < 400; round++) {
    let most = 0
    // Only pictures close to each other from left to right need comparing.
    const order = spots.toSorted((a, b) => a.x - b.x)
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n && order[j].x - order[i].x < GAP_X; j++) {
      const [a, b] = [order[i], order[j]]
      const [dx, dy] = [b.x - a.x, b.y - a.y]
      const [ox, oy] = [GAP_X - Math.abs(dx), GAP_Y - Math.abs(dy)]
      if (ox <= 0.02 || oy <= 0.02) continue
      most = Math.max(most, Math.min(ox, oy))
      if (ox / GAP_X < oy / GAP_Y) {
        const push = (ox / 2) * (dx < 0 ? -1 : 1)
        a.x -= push
        b.x += push
      } else {
        const push = (oy / 2) * (dy < 0 ? -1 : 1)
        a.y -= push
        b.y += push
      }
    }
    if (most < 0.04) break
  }
  return places.map((p, i) => ({ ...p, ...spots[i] }))
}
