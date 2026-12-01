import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Background, BaseEdge, Controls, getBezierPath, Handle, Panel, Position, ReactFlow, type Edge, type EdgeProps, type Node, type NodeProps } from '@xyflow/react'
import { curvePoint } from '../layouts'
import '@xyflow/react/dist/style.css'
import { useDetailed } from '../detail'
import type { AudienceNodeData, CurveData, DomainNodeData, RoutedData, StackNodeData, SystemNodeData } from '../graph'
import { go } from '../router'

function SystemNode({ data }: NodeProps) {
  const d = data as SystemNodeData
  const cls = ['node', 'node-system', d.faded && 'faded', d.focus && 'focus', d.instances && 'stacked'].filter(Boolean).join(' ')
  return (
    <div className={cls} style={{ borderColor: d.color }} title={d.summary}>
      <Handle type="target" position={Position.Left} />
      <div className="node-title">
        {d.logo ? <img className="node-logo" src={d.logo} alt="" /> : null}
        {d.label}
        {d.instances ? <span className="node-count">×{d.instances}</span> : null}
        {d.placeholder ? <span className="node-flag" title="Placeholder entry – not yet checked">?</span> : null}
      </div>
      {d.sub ? <div className="node-sub">{d.sub}</div> : null}
      {d.team ? (
        <span className="team-tag" style={{ background: d.color }}>
          {d.team}
        </span>
      ) : null}
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

function DomainNode({ data }: NodeProps) {
  const d = data as DomainNodeData
  return (
    <div className="node node-domain" style={{ borderColor: d.color }} title={d.summary}>
      <Handle type="target" position={Position.Left} />
      <div className="node-title">
        {d.logo ? <img className="node-logo" src={d.logo} alt="" /> : null}
        {d.label}
      </div>
      <div className="node-sub">{d.summary}</div>
      <div className="node-meta">{d.count} systems →</div>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

function AudienceNode({ data }: NodeProps) {
  const d = data as AudienceNodeData
  return (
    <div className="node node-audience" title={d.summary}>
      <Handle type="target" position={Position.Left} />
      <span className="person" aria-hidden>
        👤
      </span>
      {d.label}
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

// Mind-map lines run centre to centre, so the handles sit invisibly in the middle.
const CENTRE: CSSProperties = { top: '50%', left: '50%', transform: 'translate(-50%, -50%)', opacity: 0, pointerEvents: 'none' }
const HIDDEN: CSSProperties = { opacity: 0, pointerEvents: 'none' }

function StackRoot({ data }: NodeProps) {
  const d = data as StackNodeData
  return (
    <div className="node stack-root" style={{ borderColor: d.color }}>
      {d.label}
      <Handle type="source" position={Position.Right} style={d.radial ? CENTRE : HIDDEN} />
    </div>
  )
}

function StackGroupNode({ data }: NodeProps) {
  const d = data as StackNodeData
  return (
    <div className="node stack-group" style={{ background: d.color }} title={d.what}>
      <Handle type="target" position={Position.Left} style={d.radial ? CENTRE : HIDDEN} />
      {d.label}
      <Handle type="source" position={Position.Right} style={d.radial ? CENTRE : HIDDEN} />
    </div>
  )
}

function StackItemNode({ data }: NodeProps) {
  const d = data as StackNodeData
  const link = d.href || d.url
  const tip = [d.what, d.note && `Why: ${d.note}`, d.sharedWith?.length && `Also used in ${d.sharedWith.join(', ')}`].filter(Boolean).join('\n')
  return (
    <div className={`node stack-item ${link ? 'linked' : ''}`} style={{ borderColor: d.color }} title={tip}>
      <Handle type="target" position={Position.Left} style={d.radial ? CENTRE : HIDDEN} />
      <div className="node-title">
        {d.label}
        {d.href ? <span className="small muted">→</span> : d.url ? <span className="small muted">↗</span> : null}
        {d.note ? <span className="node-flag note" title={`Why: ${d.note}`}>!</span> : null}
      </div>
      {d.what && <div className="node-sub">{d.what}</div>}
      <Handle type="source" position={Position.Right} style={d.radial ? CENTRE : HIDDEN} />
    </div>
  )
}

const nodeTypes = { system: SystemNode, domain: DomainNode, audience: AudienceNode, stackroot: StackRoot, stackgroup: StackGroupNode, stackitem: StackItemNode }

/** Curved line that bends around boxes (bend worked out by routeCurve) and stops at the box edges. */
function CurvedEdge({ id, sourceX, sourceY, targetX, targetY, data, markerEnd, style, label, labelStyle, labelBgPadding, labelBgBorderRadius }: EdgeProps) {
  const d = data as CurveData
  const s = d.radial ? { x: sourceX, y: sourceY } : { x: sourceX - d.sw / 2, y: sourceY }
  const t = d.radial ? { x: targetX, y: targetY } : { x: targetX + d.tw / 2, y: targetY }
  const at = (u: number) => curvePoint(s, t, d.offset, u)
  const inside = (p: { x: number; y: number }, c: { x: number; y: number }, w: number, h: number) => Math.abs(p.x - c.x) < w / 2 + 3 && Math.abs(p.y - c.y) < h / 2 + 3
  let u0 = 0
  while (u0 < 0.5 && inside(at(u0), s, d.sw, d.sh)) u0 += 0.005
  let u1 = 1
  while (u1 > 0.5 && inside(at(u1), t, d.tw, d.th)) u1 -= 0.005
  const pts = Array.from({ length: 41 }, (_, i) => at(u0 + ((u1 - u0) * i) / 40))
  const path = 'M ' + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')
  const mid = at((u0 + u1) / 2)
  return (
    <BaseEdge
      id={id}
      path={path}
      markerEnd={markerEnd}
      style={style}
      label={label}
      labelX={mid.x}
      labelY={mid.y}
      labelStyle={labelStyle}
      labelBgPadding={labelBgPadding}
      labelBgBorderRadius={labelBgBorderRadius}
    />
  )
}

/** Smooth path through dagre's route points (which already avoid the boxes). */
function smoothPath(pts: { x: number; y: number }[]) {
  if (pts.length < 3) return `M ${pts[0].x},${pts[0].y} L ${pts[pts.length - 1].x},${pts[pts.length - 1].y}`
  let d = `M ${pts[0].x},${pts[0].y}`
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2
    const my = (pts[i].y + pts[i + 1].y) / 2
    d += ` Q ${pts[i].x},${pts[i].y} ${i === pts.length - 2 ? pts[i + 1].x : mx},${i === pts.length - 2 ? pts[i + 1].y : my}`
  }
  return d
}

/** Line following the route worked out at layout time; plain curve if a box has been dragged since. */
function RoutedEdge(props: EdgeProps) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd, markerStart, style, label, labelStyle, labelBgPadding, labelBgBorderRadius } = props
  const d = data as RoutedData
  // boxes can be a little taller than planned when text wraps, so allow some slack before treating it as moved
  const moved = Math.abs(sourceX - d.sx) > 2 || Math.abs(targetX - d.tx) > 2 || Math.abs(sourceY - d.sy) > 25 || Math.abs(targetY - d.ty) > 25
  let path: string
  let lx: number
  let ly: number
  if (moved) {
    ;[path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition })
  } else {
    path = smoothPath(d.points)
    lx = d.labelX ?? d.points[Math.floor(d.points.length / 2)].x
    ly = d.labelY ?? d.points[Math.floor(d.points.length / 2)].y
  }
  return (
    <BaseEdge
      id={id}
      path={path}
      markerEnd={markerEnd}
      markerStart={markerStart}
      style={style}
      label={label}
      labelX={lx}
      labelY={ly}
      labelStyle={labelStyle}
      labelBgPadding={labelBgPadding}
      labelBgBorderRadius={labelBgBorderRadius}
    />
  )
}

const edgeTypes = { curved: CurvedEdge, routed: RoutedEdge }

function DetailToggle() {
  const [detailed, setDetailed] = useDetailed()
  return (
    <div className="seg" role="group" aria-label="Level of detail">
      <button className={!detailed ? 'on' : ''} onClick={() => setDetailed(false)} title="Main systems and who uses them">
        Simple
      </button>
      <button className={detailed ? 'on' : ''} onClick={() => setDetailed(true)} title="Also supporting systems and the apps inside monorepos">
        Detailed
      </button>
    </div>
  )
}

export function Graph({
  nodes,
  edges,
  height = 560,
  detailToggle = false,
  toolbar,
}: {
  nodes: Node[]
  edges: Edge[]
  height?: number | string
  detailToggle?: boolean
  /** extra controls shown top-right */
  toolbar?: ReactNode
}) {
  // key forces a fresh, fitted view whenever the set of nodes changes (i.e. navigation)
  const key = nodes.map((n) => n.id).join(',')
  const [hover, setHover] = useState<string | null>(null)
  // Edges are controlled so hovering a box can light up its connections and fade the rest.
  const shownEdges = useMemo(
    () =>
      hover
        ? edges.map((e) => {
            const on = e.source === hover || e.target === hover
            return { ...e, animated: on, zIndex: on ? 10 : 0, className: [e.className, on ? 'edge-hl' : 'edge-dim'].filter(Boolean).join(' ') }
          })
        : edges,
    [edges, hover],
  )
  const neighbours = useMemo(() => {
    if (!hover) return null
    const set = new Set([hover])
    for (const e of edges) {
      if (e.source === hover) set.add(e.target)
      if (e.target === hover) set.add(e.source)
    }
    return set
  }, [edges, hover])
  return (
    <div className={`graph ${hover ? 'hovering' : ''}`} style={{ height }} data-hover={hover ?? undefined}>
      {neighbours && <style>{[...neighbours].map((id) => `.graph.hovering .react-flow__node[data-id="${CSS.escape(id)}"]`).join(',') + '{opacity:1 !important}'}</style>}
      <ReactFlow
        key={key}
        defaultNodes={nodes}
        edges={shownEdges}
        onNodeMouseEnter={(_, n) => setHover(n.id)}
        onNodeMouseLeave={() => setHover(null)}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        colorMode="system"
        fitView
        fitViewOptions={{ padding: 0.15 }}
        minZoom={0.2}
        nodesConnectable={false}
        onNodeClick={(_, n) => {
          const d = n.data as { href?: string; url?: string }
          if (d.href) go(d.href)
          else if (d.url) window.open(d.url, '_blank', 'noreferrer')
        }}
      >
        <Background gap={20} />
        <Controls showInteractive={false} />
        {(detailToggle || toolbar) && (
          <Panel position="top-right">
            {toolbar}
            {detailToggle && <DetailToggle />}
          </Panel>
        )}
      </ReactFlow>
    </div>
  )
}
