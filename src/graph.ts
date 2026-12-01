import dagre from '@dagrejs/dagre'
import { MarkerType, type Edge, type Node } from '@xyflow/react'
import { db } from './data/db'
import type { Connection, StackItem } from './data/types'
import { clusterLayout, routeCurve, treeLayout, type LNode, type Rect } from './layouts'
import { href } from './router'

export interface SystemNodeData extends Record<string, unknown> {
  label: string
  sub: string
  team?: string
  color: string
  href: string
  summary: string
  faded?: boolean
  focus?: boolean
  instances?: number
  placeholder?: boolean
  logo?: string
}

export interface DomainNodeData extends Record<string, unknown> {
  label: string
  summary: string
  count: number
  color: string
  href: string
  logo?: string
}

export interface AudienceNodeData extends Record<string, unknown> {
  label: string
  summary?: string
}

export interface CurveData extends Record<string, unknown> {
  /** sideways bend in px, from routeCurve */
  offset: number
  /** radial: handles are at box centres; tree: source handle on the right edge, target on the left */
  radial: boolean
  sw: number
  sh: number
  tw: number
  th: number
}

export interface StackNodeData extends Record<string, unknown> {
  label: string
  what?: string
  note?: string
  color: string
  href?: string
  url?: string
  sharedWith?: string[]
  radial?: boolean
}

const SIZE: Record<string, { w: number; h: number }> = {
  system: { w: 190, h: 74 },
  domain: { w: 240, h: 96 },
  audience: { w: 160, h: 44 },
  stackroot: { w: 150, h: 60 },
  stackgroup: { w: 150, h: 40 },
  stackitem: { w: 210, h: 62 },
}

export interface RoutedData extends Record<string, unknown> {
  /** route from dagre that goes around boxes (box-edge to box-edge) */
  points: { x: number; y: number }[]
  labelX?: number
  labelY?: number
  /** where the handles were when the route was made – if a box is dragged, fall back to a plain curve */
  sx: number
  sy: number
  tx: number
  ty: number
}

function layout(nodes: Node[], edges: Edge[], rankdir: 'LR' | 'TB' = 'LR') {
  const g = new dagre.graphlib.Graph({ multigraph: true })
  // edgesep keeps parallel lines apart; labels get their own space so they don't sit on boxes
  g.setGraph({ rankdir, nodesep: 36, ranksep: 120, edgesep: 18, marginx: 20, marginy: 20 })
  g.setDefaultEdgeLabel(() => ({}))
  const size = (n: Node) => SIZE[n.type ?? 'system'] ?? SIZE.system
  for (const n of nodes) g.setNode(n.id, { width: size(n).w, height: size(n).h })
  for (const e of edges) {
    const text = typeof e.label === 'string' ? e.label : ''
    g.setEdge(e.source, e.target, { width: text ? text.length * 6.2 + 12 : 0, height: text ? 18 : 0, labelpos: 'c' }, e.id)
  }
  dagre.layout(g)
  const centre = new Map<string, { x: number; y: number }>()
  for (const n of nodes) {
    const p = g.node(n.id)
    centre.set(n.id, p)
    n.position = { x: p.x - size(n).w / 2, y: p.y - size(n).h / 2 }
  }
  const byId = new Map(nodes.map((n) => [n.id, n]))
  for (const e of edges) {
    const de = g.edge({ v: e.source, w: e.target, name: e.id }) as { points?: { x: number; y: number }[]; x?: number; y?: number } | undefined
    if (!de?.points?.length) continue
    const sc = centre.get(e.source)!
    const tc = centre.get(e.target)!
    e.type = 'routed'
    e.data = {
      ...(e.data ?? {}),
      points: de.points,
      labelX: de.x,
      labelY: de.y,
      // handles: source on the right edge, target on the left edge
      sx: sc.x + size(byId.get(e.source)!).w / 2,
      sy: sc.y,
      tx: tc.x - size(byId.get(e.target)!).w / 2,
      ty: tc.y,
    } satisfies RoutedData
  }
  return { nodes, edges }
}

const ARROW = { type: MarkerType.ArrowClosed, width: 18, height: 18 }

function edge(id: string, source: string, target: string, opts: { label?: string; className?: string; arrows?: 'end' | 'both' | 'none' } = {}): Edge {
  const arrows = opts.arrows ?? 'end'
  return {
    id,
    source,
    target,
    label: opts.label,
    markerEnd: arrows === 'none' ? undefined : ARROW,
    markerStart: arrows === 'both' ? ARROW : undefined,
    className: opts.className,
    labelBgPadding: [4, 2],
    labelBgBorderRadius: 4,
  }
}

/** Edge for `from` listing connection `c`: arrows show what flows into what. */
function connectionEdge(from: string, c: Connection, className?: string): Edge {
  const dir = c.direction ?? 'in'
  const [source, target] = dir === 'out' ? [from, c.id] : [c.id, from]
  return edge(`${from}~${c.id}`, source, target, { label: c.how, className, arrows: dir === 'both' ? 'both' : 'end' })
}

/** Top level: one node per domain; lines show which areas interact. */
export function overviewGraph() {
  const nodes: Node<DomainNodeData>[] = db.domainList.map((d) => ({
    id: d.id,
    type: 'domain',
    position: { x: 0, y: 0 },
    data: { label: d.name, summary: d.summary, count: db.systemsIn(d.id).length, color: d.color!, href: href('domain', d.id), logo: db.logo(d.logo) },
  }))
  const links = new Map<string, Set<string>>()
  const addLink = (a: string, b: string, how?: string) => {
    if (a === b || !db.domains.has(a) || !db.domains.has(b)) return
    const k = [a, b].sort().join('|')
    const v = links.get(k) ?? new Set()
    if (how) v.add(how)
    links.set(k, v)
  }
  for (const d of db.domainList) for (const c of d.connects_to ?? []) addLink(d.id, c.id, c.how)
  for (const s of db.systemList)
    for (const c of s.connects_to ?? []) {
      const t = db.systems.get(c.id)
      if (t) addLink(s.domain, t.domain)
    }
  const edges = [...links.entries()].map(([k, how]) => {
    const [a, b] = k.split('|')
    return edge(k, a, b, { label: [...how].join(', ') || undefined, arrows: 'none' })
  })
  return layout(nodes, edges, 'LR')
}

export interface GraphOpts {
  /** add systems connected to the focus ones (faded) */
  neighbours?: boolean
  /** id to outline */
  highlight?: string
  /** detailed view: supporting systems and monorepo parts */
  detailed?: boolean
  /** show the kinds of people who use focus systems directly (default true) */
  audiences?: boolean
}

export function systemsGraph(focusIds: string[], opts: GraphOpts = {}) {
  const detailed = !!opts.detailed
  const single = focusIds.length === 1
  const visible = (id: string) => {
    const s = db.systems.get(id)
    return !!s && (detailed || db.isMain(s))
  }
  const focusList = focusIds.filter((id) => db.systems.has(id) && (single || visible(id)))
  const focus = new Set(focusList)
  const included = new Set(focusList)
  if (opts.neighbours) {
    for (const id of focusList) {
      for (const c of db.systems.get(id)?.connects_to ?? []) if (visible(c.id)) included.add(c.id)
      for (const u of db.usedBy(id)) if (visible(u.system.id)) included.add(u.system.id)
      if (detailed) for (const p of db.partsOf(id)) included.add(p.id)
    }
  }

  const nodes: Node[] = []
  const edges: Edge[] = []

  for (const id of included) {
    const s = db.systems.get(id)!
    const team = s.owners?.[0] ? db.teams.get(s.owners[0]) : undefined
    const outside = !focus.has(id)
    const data: SystemNodeData = {
      label: s.name,
      sub: s.part_of ? `part of ${db.systems.get(s.part_of)?.name ?? s.part_of}` : outside ? (db.domains.get(s.domain)?.name ?? s.domain) : (s.kind ?? ''),
      team: team?.name,
      color: db.teamColor(s),
      href: href('system', s.id),
      summary: s.summary,
      faded: outside,
      focus: opts.highlight === id,
      instances: s.instances?.length,
      placeholder: s.placeholder,
      logo: db.logo(s.logo),
    }
    nodes.push({ id, type: 'system', position: { x: 0, y: 0 }, data })
  }

  for (const id of included) {
    const s = db.systems.get(id)!
    for (const c of s.connects_to ?? []) {
      if (!included.has(c.id)) continue
      // only edges touching a focus system, otherwise the faded fringe gets noisy
      if (!focus.has(id) && !focus.has(c.id)) continue
      edges.push(connectionEdge(id, c, focus.has(id) && focus.has(c.id) ? undefined : 'edge-faded'))
    }
    if (s.part_of && included.has(s.part_of)) edges.push(edge(`${id}~partof`, s.part_of, id, { label: 'contains', className: 'edge-part', arrows: 'none' }))
  }

  // people who use the focus systems directly
  if (opts.audiences !== false) {
    for (const id of focusList) {
      for (const a of db.systems.get(id)?.audiences ?? []) {
        const aud = db.audiences.get(a)
        if (!aud) continue
        const nid = `aud:${a}`
        if (!nodes.some((n) => n.id === nid)) nodes.push({ id: nid, type: 'audience', position: { x: 0, y: 0 }, data: { label: aud.name, summary: aud.summary } satisfies AudienceNodeData })
        // system → people: people sit at the end of the flow, on the right
        edges.push(edge(`${id}~${nid}`, id, nid, { className: 'edge-audience' }))
      }
    }
  }

  return layout(nodes, edges, 'LR')
}

const GROUP_COLORS = ['#2a78d6', '#1f9e74', '#d6762a', '#9a4fd0', '#c43d5a', '#3a9fb4', '#8a8a2a', '#5b6bd6']

/**
 * How a system is built, as either
 *  - 'radial': mind map – system in the centre, each group as its own cluster with its tools around it
 *  - 'tree':   left-to-right tree, easier to read top to bottom
 * Items can also point at each other across branches with `runs:` / `includes:` (dashed arrows).
 */
export function stackGraph(systemId: string, mode: 'radial' | 'tree' = 'radial') {
  const s = db.systems.get(systemId)
  const nodes: Node[] = []
  const edges: Edge[] = []
  if (!s?.stack?.length) return { nodes, edges, height: 0 }
  const radial = mode === 'radial'

  interface T {
    id: string
    type: string
    data: StackNodeData
    depth: number
    children: T[]
    leaves: number
    angle: number
    x: number
    y: number
    color: string
    item?: StackItem
  }
  let n = 0
  const byName = new Map<string, T>()
  const fromItem = (item: StackItem, depth: number, color: string): T => {
    const sys = item.system ? db.systems.get(item.system) : undefined
    const t: T = {
      id: `i${n++}`,
      type: 'stackitem',
      depth,
      color,
      angle: 0,
      x: 0,
      y: 0,
      leaves: 0,
      item,
      data: {
        label: item.name,
        what: item.what ?? sys?.summary,
        note: item.note,
        color,
        radial,
        href: sys ? href('system', sys.id) : undefined,
        url: item.url,
        sharedWith: db.stackUsers(item.name, systemId).map((x) => x.name),
      },
      children: (item.children ?? []).map((c) => fromItem(c, depth + 1, color)),
    }
    byName.set(item.name.toLowerCase(), t)
    return t
  }
  const root: T = {
    id: 'root',
    type: 'stackroot',
    depth: 0,
    color: db.teamColor(s),
    angle: 0,
    x: 0,
    y: 0,
    leaves: 0,
    data: { label: s.name, color: db.teamColor(s), radial },
    children: s.stack.map((g, gi) => {
      const color = GROUP_COLORS[gi % GROUP_COLORS.length]
      return {
        id: `g${gi}`,
        type: 'stackgroup',
        depth: 1,
        color,
        angle: 0,
        x: 0,
        y: 0,
        leaves: 0,
        data: { label: g.group, what: g.what, color, radial },
        children: (g.items ?? []).map((it) => fromItem(it, 2, color)),
      }
    }),
  }
  const count = (t: T): number => (t.leaves = t.children.length ? t.children.reduce((a, c) => a + count(c), 0) : 1)
  count(root)
  const groups = root.children

  // both layouts return box centres
  const toL = (t: T): LNode => ({ id: t.id, w: SIZE[t.type].w, h: SIZE[t.type].h, children: t.children.map(toL) })
  const centres = (radial ? clusterLayout : treeLayout)(toL(root))
  const apply = (t: T) => {
    const p = centres.get(t.id)!
    t.x = p.x
    t.y = p.y
    t.children.forEach(apply)
  }
  apply(root)

  const walk = (t: T, parent?: T) => {
    const size = SIZE[t.type]
    const pos = { x: t.x - size.w / 2, y: t.y - size.h / 2 }
    nodes.push({ id: t.id, type: t.type, position: pos, data: t.data })
    if (parent) {
      const e = edge(`${parent.id}~${t.id}`, parent.id, t.id, { arrows: 'none', className: 'edge-tree' })
      e.type = radial ? 'straight' : 'default'
      e.style = { stroke: t.color, strokeWidth: t.depth === 1 ? 4 : t.depth === 2 ? 2.5 : 1.5 }
      edges.push(e)
    }
    t.children.forEach((c) => walk(c, t))
  }
  walk(root)

  // cross-links between branches, curved around any boxes in the way
  const all: T[] = []
  const collect = (t: T) => {
    all.push(t)
    t.children.forEach(collect)
  }
  collect(root)
  const rect = (t: T): Rect => ({ x1: t.x - SIZE[t.type].w / 2, y1: t.y - SIZE[t.type].h / 2, x2: t.x + SIZE[t.type].w / 2, y2: t.y + SIZE[t.type].h / 2 })
  for (const t of byName.values()) {
    const links: [string[] | undefined, string][] = [
      [t.item?.runs, 'runs'],
      [t.item?.includes, 'includes'],
    ]
    for (const [list, label] of links)
      for (const name of list ?? []) {
        const target = byName.get(name.toLowerCase())
        if (!target) continue
        const obstacles = all.filter((o) => o !== t && o !== target).map(rect)
        const offset = routeCurve({ x: t.x, y: t.y }, { x: target.x, y: target.y }, obstacles)
        const e = edge(`${t.id}~x~${target.id}`, t.id, target.id, { label, className: 'edge-cross' })
        e.type = 'curved'
        e.data = { offset, radial, sw: SIZE[t.type].w, sh: SIZE[t.type].h, tw: SIZE[target.type].w, th: SIZE[target.type].h } satisfies CurveData
        edges.push(e)
      }
  }

  const height = radial ? 820 : Math.max(360, Math.min(1100, root.leaves * 74 * 0.8 + groups.length * 30 + 80))
  return { nodes, edges, height }
}
