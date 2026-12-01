// Layouts for the "how it's built" graph, kept free of imports so they can be tested on their own.
//
// Cluster layout for mind maps: the root in the centre, each group as its own
// cluster (group box in the middle, its items fanned around it, facing away
// from the root), then clusters pushed apart until there's clear space between them.
// Pure function with no imports so it can be tested on its own.

export interface LNode {
  id: string
  w: number
  h: number
  children: LNode[]
}

export interface Point {
  x: number
  y: number
}

interface Box {
  x1: number
  y1: number
  x2: number
  y2: number
}

const leaves = (t: LNode): number => (t.children.length ? t.children.reduce((a, c) => a + leaves(c), 0) : 1)

const CLUSTER_GAP = 110 // empty space between clusters
const RING_STEP = 230 // distance between rings inside a cluster
const STRETCH = 1.5 // clusters are wider than tall, like the boxes

export function clusterLayout(root: LNode): Map<string, Point> {
  const pos = new Map<string, Point>()
  pos.set(root.id, { x: 0, y: 0 })
  const groups = root.children
  if (!groups.length) return pos
  const total = groups.reduce((a, g) => a + leaves(g), 0)

  // 1. lay out each cluster around its own group box, fanning away from the root
  let a = -Math.PI / 2
  const clusters = groups.map((g) => {
    const share = (2 * Math.PI * leaves(g)) / total
    const dir = a + share / 2
    a += share
    const local = new Map<string, Point>([[g.id, { x: 0, y: 0 }]])
    const sizes = new Map<string, LNode>([[g.id, g]])
    const L = leaves(g)
    const span = Math.min(1.7 * Math.PI, Math.max(0.9 * Math.PI, L * 0.6))
    const r1 = Math.max(230, (L * 150) / span)
    const place = (t: LNode, from: number, to: number, depth: number) => {
      const n = leaves(t)
      let at = from
      for (const c of t.children) {
        const s = ((to - from) * leaves(c)) / n
        const ang = at + s / 2
        const r = r1 + (depth - 1) * RING_STEP
        local.set(c.id, { x: Math.cos(ang) * r * STRETCH, y: Math.sin(ang) * r })
        sizes.set(c.id, c)
        place(c, at, at + s, depth + 1)
        at += s
      }
    }
    place(g, dir - span / 2, dir + span / 2, 1)
    let box: Box = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity }
    for (const [id, p] of local) {
      const nd = sizes.get(id)!
      box = {
        x1: Math.min(box.x1, p.x - nd.w / 2),
        y1: Math.min(box.y1, p.y - nd.h / 2),
        x2: Math.max(box.x2, p.x + nd.w / 2),
        y2: Math.max(box.y2, p.y + nd.h / 2),
      }
    }
    return { dir, local, box, dist: 0 }
  })

  // 2. push clusters out from the centre until none overlap each other or the root
  const rootBox: Box = { x1: -root.w / 2, y1: -root.h / 2, x2: root.w / 2, y2: root.h / 2 }
  const centre = (c: (typeof clusters)[number]): Point => ({ x: Math.cos(c.dir) * c.dist * 1.3, y: Math.sin(c.dir) * c.dist })
  const world = (c: (typeof clusters)[number]): Box => {
    const o = centre(c)
    return { x1: c.box.x1 + o.x, y1: c.box.y1 + o.y, x2: c.box.x2 + o.x, y2: c.box.y2 + o.y }
  }
  const hit = (p: Box, q: Box, pad: number) => p.x1 < q.x2 + pad && q.x1 < p.x2 + pad && p.y1 < q.y2 + pad && q.y1 < p.y2 + pad
  for (const c of clusters) c.dist = 200
  for (let iter = 0; iter < 2000; iter++) {
    let moved = false
    const boxes = clusters.map(world)
    clusters.forEach((c, i) => {
      if (hit(boxes[i], rootBox, CLUSTER_GAP)) {
        c.dist += 15
        moved = true
      }
      for (let j = i + 1; j < clusters.length; j++) {
        if (hit(boxes[i], boxes[j], CLUSTER_GAP)) {
          c.dist += 15
          clusters[j].dist += 15
          moved = true
        }
      }
    })
    if (!moved) break
  }

  for (const c of clusters) {
    const o = centre(c)
    for (const [id, p] of c.local) pos.set(id, { x: p.x + o.x, y: p.y + o.y })
  }
  return pos
}

/**
 * Tree layout: left to right, one row per leaf, extra space between groups.
 * Returns box centres, like clusterLayout.
 */
export function treeLayout(root: LNode): Map<string, Point> {
  const ROW = 74
  const GROUP_GAP = 40
  const COL = [0, 210, 450, 700, 950, 1200] // left edge of each depth's column
  const pos = new Map<string, Point>()
  let y = 0
  const place = (t: LNode, depth: number): number => {
    let cy: number
    if (!t.children.length) {
      cy = y
      y += ROW
    } else {
      const ys = t.children.map((c) => place(c, depth + 1))
      cy = (ys[0] + ys[ys.length - 1]) / 2
    }
    pos.set(t.id, { x: COL[Math.min(depth, COL.length - 1)] + t.w / 2, y: cy })
    return cy
  }
  const ys = root.children.map((g) => {
    const gy = place(g, 1)
    y += GROUP_GAP
    return gy
  })
  pos.set(root.id, { x: COL[0] + root.w / 2, y: ys.length ? (ys[0] + ys[ys.length - 1]) / 2 : 0 })
  return pos
}

export interface Rect {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** Point on the quadratic curve p → q bent sideways by `offset` px, at u ∈ [0, 1]. */
export function curvePoint(p: Point, q: Point, offset: number, u: number): Point {
  const dx = q.x - p.x
  const dy = q.y - p.y
  const len = Math.hypot(dx, dy) || 1
  const c = { x: (p.x + q.x) / 2 + (-dy / len) * offset, y: (p.y + q.y) / 2 + (dx / len) * offset }
  return {
    x: (1 - u) ** 2 * p.x + 2 * (1 - u) * u * c.x + u * u * q.x,
    y: (1 - u) ** 2 * p.y + 2 * (1 - u) * u * c.y + u * u * q.y,
  }
}

export function curveHits(p: Point, q: Point, offset: number, obstacles: Rect[]): number {
  let hits = 0
  for (const r of obstacles) {
    for (let i = 1; i < 60; i++) {
      const pt = curvePoint(p, q, offset, i / 60)
      if (pt.x > r.x1 - 6 && pt.x < r.x2 + 6 && pt.y > r.y1 - 6 && pt.y < r.y2 + 6) {
        hits++
        break
      }
    }
  }
  return hits
}

/**
 * How far to bend a line from p to q so it doesn't pass through any obstacle
 * (the boxes at either end should not be in `obstacles`). Tries straight first,
 * then increasingly curved to each side; falls back to the least-bad option.
 */
export function routeCurve(p: Point, q: Point, obstacles: Rect[]): number {
  const len = Math.hypot(q.x - p.x, q.y - p.y)
  let best = 0
  let bestHits = Infinity
  // relative bends first (look natural on long lines), then wide absolute ones
  // for short hops between boxes stacked on top of each other
  const options = [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45, 0.6, -0.6, 0.8, -0.8, 1, -1].map((k) => k * len)
  for (const px of [260, 340, 420, 520, 640, 780]) options.push(px, -px)
  for (const off of options) {
    const h = curveHits(p, q, off, obstacles)
    if (h === 0) return off
    if (h < bestHits) {
      bestHits = h
      best = off
    }
  }
  return best
}
