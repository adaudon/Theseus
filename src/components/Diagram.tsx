import { useEffect, useRef, useState } from 'react'
import { db } from '../data/db'
import type { DiagramRef } from '../data/types'

let counter = 0

export function Mermaid({ code }: { code: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setError(null)
    ;(async () => {
      const mermaid = (await import('mermaid')).default
      const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
      // 'loose' allows `click X href "#/system/x"` links inside diagrams
      mermaid.initialize({ startOnLoad: false, theme: dark ? 'dark' : 'default', securityLevel: 'loose' })
      try {
        const { svg, bindFunctions } = await mermaid.render(`mmd-${++counter}`, code)
        if (!cancelled && ref.current) {
          ref.current.innerHTML = svg
          bindFunctions?.(ref.current)
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? String(e))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [code])

  if (error) return <pre className="error">Diagram error: {error}</pre>
  return <div className="mermaid-box" ref={ref} />
}

const safe = (id: string) => id.replace(/[^a-zA-Z0-9]/g, '_')
const esc = (s: string) => s.replace(/"/g, "'")

/** Builds the "old capabilities → new systems" map from capabilities.yaml and each system's `provides`. */
export function capabilityMermaid(): string {
  const lines = ['flowchart LR']
  const groups = new Map<string, typeof db.capabilities>()
  for (const c of db.capabilities) groups.set(c.group, [...(groups.get(c.group) ?? []), c])

  lines.push('  subgraph OLD["GDA capabilities"]', '    direction TB')
  for (const [g, caps] of groups) {
    lines.push(`    subgraph G_${safe(g)}["${esc(g)}"]`)
    for (const c of caps) lines.push(`      C_${safe(c.id)}["${esc(c.name)}"]`)
    lines.push('    end')
  }
  lines.push('  end')

  // New systems, grouped by owning team
  const providers = db.systemList.filter((s) => s.provides?.length)
  const byTeam = new Map<string, typeof providers>()
  for (const s of providers) {
    const t = s.owners?.[0] ?? 'unowned'
    byTeam.set(t, [...(byTeam.get(t) ?? []), s])
  }
  for (const [t, list] of byTeam) {
    const team = db.teams.get(t)
    lines.push(`  subgraph T_${safe(t)}["${esc(team?.name ?? t)}"]`)
    for (const s of list) lines.push(`    S_${safe(s.id)}["${esc(s.name)}${s.instances ? ` ×${s.instances.length}` : ''}"]`)
    lines.push('  end')
    if (team?.color) lines.push(`  style T_${safe(t)} stroke:${team.color},stroke-width:2px`)
  }
  for (const s of providers) {
    for (const p of s.provides!) lines.push(`  C_${safe(p)} --> S_${safe(s.id)}`)
    lines.push(`  click S_${safe(s.id)} href "#/system/${s.id}"`)
  }
  return lines.join('\n')
}

export function Diagram({ d }: { d: DiagramRef }) {
  let body
  if (d.type === 'image') {
    const url = d.file ? db.image(d.file) : undefined
    body = url ? (
      <a href={url} target="_blank" rel="noreferrer">
        <img className="diagram-img" src={url} alt={d.title} />
      </a>
    ) : (
      <p className="muted">Image "{d.file}" not found.</p>
    )
  } else if (d.type === 'mermaid') {
    const code = d.file ? db.mermaid(d.file) : undefined
    body = code ? <Mermaid code={code} /> : <p className="muted">Diagram "{d.file}" not found.</p>
  } else if (d.type === 'capability-map') {
    body = <Mermaid code={capabilityMermaid()} />
  } else {
    body = <p className="muted">Unknown diagram type "{(d as DiagramRef).type}".</p>
  }
  // Prototype reminder: which diagrams are Mermaid rather than React Flow
  const engine =
    d.type === 'capability-map'
      ? 'Mermaid – generated from capabilities.yaml and each system’s provides:'
      : d.type === 'mermaid'
        ? `Mermaid – from data/diagrams/${d.file}`
        : undefined
  return (
    <div className="diagram">
      {engine && (
        <div className="proto-note" title="Prototype only – won't be in the final product">
          <strong>Prototype note:</strong> drawn with {engine}
        </div>
      )}
      {d.description ? <p className="muted">{d.description}</p> : null}
      {body}
    </div>
  )
}
