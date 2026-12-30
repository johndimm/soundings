export type Point = { x: number; y: number }

/** How far a picture with its title and year reaches from its middle: to either side, up and down. */
export type Size = { side: number; up: number; down: number }

/** The size of a node as the graph draws it: it breaks a title at the same places, and leaves out the years when packed. */
export function sizeOf({ title, is_person, year }: { title: string; is_person?: boolean; year?: number }, packed: boolean): Size {
  const lines = [0]
  for (const word of title.split(/\s+/)) {
    const joined = lines[lines.length - 1] + 1 + word.length
    if (lines[0] && joined * 7 >= (is_person ? 90 : 100)) lines.push(word.length)
    else lines[lines.length - 1] = lines[0] ? joined : word.length
  }
  const picture = is_person ? 25 : 32
  return { side: Math.max(picture, Math.max(...lines) * 2.8), up: year && !is_person && !packed ? 52 : picture, down: (is_person ? 43 : 49) + 12 * (lines.length - 1) }
}

/** How long one line is, how near two may come, how far lines keep from a picture, and the space between two with their titles. */
const RELAXED = { STEP: 135, ROOM: 105, CLEAR: 55, GAP: 14 }
const PACKED = { STEP: 70, ROOM: 76, CLEAR: 30, GAP: 5 }
/** How bad a crossing is, compared with being at a wrong distance. */
const CROSSING = 2.5
/** How many milliseconds to look for something better. */
const TIME = 600

/** How many steps apart any two are. Those that aren't connected count as a little further than the furthest. */
function stepsApart(n: number, near: number[][]): number[][] {
  const steps = near.map((_, from) => {
    const row = new Array<number>(n).fill(-1)
    row[from] = 0
    const queue = [from]
    for (const a of queue) for (const b of near[a]) if (row[b] < 0) {
      row[b] = row[a] + 1
      queue.push(b)
    }
    return row
  })
  const far = Math.max(...steps.flat()) + 1
  return steps.map(row => row.map(d => (d < 0 ? far : d)))
}

/** Turns or mirrors a new arrangement so that those already on screen travel as little as possible. */
function align(xs: number[], ys: number[], old: (Point | undefined)[]) {
  const kept = old.flatMap((p, i) => (p ? [i] : []))
  if (!kept.length) return
  const mean = (f: (i: number) => number) => kept.reduce((s, i) => s + f(i), 0) / kept.length
  const [cx, cy, ox, oy] = [mean(i => xs[i]), mean(i => ys[i]), mean(i => old[i]!.x), mean(i => old[i]!.y)]
  let best = { gain: -1, cos: 1, sin: 0, flip: 1 }
  for (const flip of [1, -1]) {
    let [dot, turn] = [0, 0]
    for (const i of kept) {
      const [x, y, u, v] = [(xs[i] - cx) * flip, ys[i] - cy, old[i]!.x - ox, old[i]!.y - oy]
      dot += x * u + y * v
      turn += x * v - y * u
    }
    const gain = Math.hypot(dot, turn)
    if (gain > best.gain) best = { gain, cos: gain ? dot / gain : 1, sin: gain ? turn / gain : 0, flip }
  }
  for (let i = 0; i < xs.length; i++) {
    const [x, y] = [(xs[i] - cx) * best.flip, ys[i] - cy]
    xs[i] = ox + x * best.cos - y * best.sin
    ys[i] = oy + x * best.sin + y * best.cos
  }
}

/**
 * Where everything goes, worked out before anything is drawn. Whatever is few steps apart ends up close together,
 * then single ones are moved for as long as that takes away crossings, lines through pictures, and crowding.
 * With `gently` it keeps to the arrangement in `before`, only easing what is too far, too near or in the way.
 * `before` has the places of those on screen, `parent` what each new one grows out of; `wide` is the shape of the screen,
 * `packed` puts everything as close together as the titles allow, whose sizes are in `sizes`.
 */
export function arrange(ids: string[], sizes: Size[], links: [string, string][], before: Map<string, Point>, parent: Map<string, string>, wide = 1, gently = false, packed = false): Map<string, Point> {
  const { STEP, ROOM, CLEAR, GAP } = packed ? PACKED : RELAXED
  const n = ids.length
  if (n < 2) return new Map(ids.map(id => [id, before.get(id) ?? { x: 0, y: 0 }]))
  const index = new Map(ids.map((id, i) => [id, i]))
  const lines = links.map(([a, b]) => [index.get(a)!, index.get(b)!])
  const near: number[][] = ids.map(() => [])
  lines.forEach(([a, b]) => { near[a].push(b); near[b].push(a) })
  const mine: number[][] = ids.map((_, i) => lines.flatMap((l, k) => (l.includes(i) ? [k] : [])))
  // Packed, those further apart in steps are hardly further apart on the screen: a ball instead of a star.
  // Something with many lines needs longer ones, or its neighbours don't fit around it.
  const long = lines.map(([a, b]) => STEP * (packed ? 1 : Math.max(1, Math.sqrt(Math.max(near[a].length, near[b].length) / 6))))
  const apart = stepsApart(n, near).map(row => row.map(d => (packed ? d ** 0.55 : d) * STEP))
  lines.forEach(([a, b], k) => { apart[a][b] = apart[b][a] = long[k] })

  let seed = n * 7919 + links.length
  const random = () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647 }
  const old = ids.map(id => before.get(id))

  /** Moves everything towards its right distance from everything else. */
  const settle = (xs: number[], ys: number[], rounds: number) => {
    for (let r = 0; r < rounds; r++) for (let i = 0; i < n; i++) {
      let [x, y, sum] = [0, 0, 0]
      for (let j = 0; j < n; j++) if (j !== i) {
        const [dx, dy] = [xs[i] - xs[j], ys[i] - ys[j]]
        const [d, goal] = [Math.hypot(dx, dy) || 1, apart[i][j]]
        const weight = 1 / (goal * goal)
        x += weight * (xs[j] + (dx * goal) / d)
        y += weight * (ys[j] + (dy * goal) / d)
        sum += weight
      }
      xs[i] = x / sum
      ys[i] = y / sum
    }
  }

  const cross = (xs: number[], ys: number[], a: number, b: number, c: number, d: number) => {
    const side = (p: number, q: number, r: number) => (xs[q] - xs[p]) * (ys[r] - ys[p]) - (ys[q] - ys[p]) * (xs[r] - xs[p])
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
  }
  /** How much picture `i` is in the way of line `k`: 0 when it is well clear of it. */
  const blocks = (xs: number[], ys: number[], i: number, k: number) => {
    const [a, b] = lines[k]
    if (i === a || i === b) return 0
    const [dx, dy] = [xs[b] - xs[a], ys[b] - ys[a]]
    const t = Math.max(0, Math.min(1, ((xs[i] - xs[a]) * dx + (ys[i] - ys[a]) * dy) / (dx * dx + dy * dy || 1)))
    return Math.max(0, 1 - Math.hypot(xs[i] - xs[a] - t * dx, ys[i] - ys[a] - t * dy) / CLEAR)
  }
  /** How far `i` and `j` with their titles reach into each other, sideways and up or down. */
  const overlap = (xs: number[], ys: number[], i: number, j: number) => {
    const [high, low] = ys[i] < ys[j] ? [i, j] : [j, i]
    return [sizes[i].side + sizes[j].side + GAP - Math.abs(xs[i] - xs[j]), sizes[high].down + sizes[low].up + GAP - ys[low] + ys[high]]
  }
  /** What is wrong around `i`: the same measure for every place it could have. */
  const wrong = (xs: number[], ys: number[], i: number) => {
    let cost = 0
    for (let j = 0; j < n; j++) if (j !== i) {
      const d = Math.hypot(xs[i] - xs[j], ys[i] - ys[j])
      cost += 1.5 * (d / apart[i][j] - 1) ** 2
      if (d < ROOM) cost += 15 * (1 - d / ROOM)
      const [x, y] = overlap(xs, ys, i, j)
      if (x > 0 && y > 0) cost += Math.min(x, y) / 10
    }
    for (const k of mine[i]) {
      const [a, b] = lines[k]
      cost += 1.5 * (Math.hypot(xs[a] - xs[b], ys[a] - ys[b]) / long[k] - 1) ** 2
      for (let m = 0; m < lines.length; m++) {
        const [c, d] = lines[m]
        if (c !== a && c !== b && d !== a && d !== b && cross(xs, ys, a, b, c, d)) cost += CROSSING
      }
      for (let j = 0; j < n; j++) cost += 2.5 * blocks(xs, ys, j, k)
    }
    for (let k = 0; k < lines.length; k++) cost += 2.5 * blocks(xs, ys, i, k)
    return cost
  }

  const start = performance.now()
  const spent = () => (performance.now() - start) / TIME
  type Try = { xs: number[]; ys: number[]; cost: number }
  const tries: Try[] = []
  for (let t = 0; t < (gently ? 1 : 2) || (!gently && t < 12 && spent() < 0.35); t++) {
    const [xs, ys] = [new Array<number>(n), new Array<number>(n)]
    ids.forEach((id, i) => {
      // The first try starts from what is on the screen, the others from nothing.
      const from = t === 0 ? old[i] ?? { x: xs[index.get(parent.get(id) ?? '') ?? -1] ?? 0, y: ys[index.get(parent.get(id) ?? '') ?? -1] ?? 0 } : { x: 0, y: 0 }
      const jitter = t === 0 ? (old[i] ? 0 : STEP) : STEP * Math.sqrt(n)
      xs[i] = from.x + (random() - 0.5) * jitter * (t ? wide : 1)
      ys[i] = from.y + (random() - 0.5) * jitter
    })
    settle(xs, ys, 60)
    tries.push({ xs, ys, cost: ids.reduce((s, _, i) => s + wrong(xs, ys, i), 0) })
  }
  tries.sort((a, b) => a.cost - b.cost)

  const finalists = tries.slice(0, 2)
  finalists.forEach((one, f) => {
    const { xs, ys } = one
    const [from, until] = [spent(), 0.3 + ((gently ? 0.1 : 0.7) * (f + 1)) / finalists.length]
    // At first a move for the worse is sometimes taken, to get out of a tangle; in the end only better ones are.
    for (let i = 0; spent() < until; i = (i + 1) % n) {
      const done = (spent() - from) / (until - from)
      const heat = done < 0.7 && !gently ? 1.2 * (1 - done / 0.7) ** 2 : 0
      let now = wrong(xs, ys, i)
      for (let k = 0; k < 4; k++) {
        const [x, y] = [xs[i], ys[i]]
        const [angle, far] = [random() * 2 * Math.PI, (gently || random() < 0.5 ? 60 : 420) * (1 - 0.8 * done) * random()]
        // Mostly around where it is, sometimes next to one of its neighbours.
        const by = !gently && random() < 0.25 && near[i].length ? near[i][Math.floor(random() * near[i].length)] : -1
        xs[i] = by < 0 ? x + far * Math.cos(angle) : xs[by] + STEP * Math.cos(angle)
        ys[i] = by < 0 ? y + far * Math.sin(angle) : ys[by] + STEP * Math.sin(angle)
        const cost = wrong(xs, ys, i)
        if (cost < now || (heat && random() < Math.exp((now - cost) / heat))) now = cost
        else [xs[i], ys[i]] = [x, y]
      }
    }
    one.cost = ids.reduce((s, _, i) => s + wrong(xs, ys, i), 0)
  })
  const { xs, ys } = finalists.reduce((a, b) => (b.cost < a.cost ? b : a))
  align(xs, ys, old)
  // Whatever still overlaps is pushed apart, the shortest way.
  for (let round = 0, touching = true; touching && round < 300; round++) {
    touching = false
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) {
      const [dx, dy] = [xs[i] - xs[j], ys[i] - ys[j]]
      const [x, y] = overlap(xs, ys, i, j)
      if (x < 0.5 || y < 0.5) continue
      touching = true
      if (x < y) {
        xs[i] += (Math.sign(dx || 1) * x) / 2
        xs[j] -= (Math.sign(dx || 1) * x) / 2
      } else {
        ys[i] += (Math.sign(dy || 1) * y) / 2
        ys[j] -= (Math.sign(dy || 1) * y) / 2
      }
    }
  }
  return new Map(ids.map((id, i) => [id, { x: xs[i], y: ys[i] }]))
}
