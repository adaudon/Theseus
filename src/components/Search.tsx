import { useEffect, useMemo, useRef, useState } from 'react'
import { db } from '../data/db'
import { go, href } from '../router'

interface Hit {
  kind: 'System' | 'Domain' | 'Team' | 'Beamline' | 'Term'
  name: string
  detail: string
  href: string
  score: number
}

function score(q: string, name: string, extra: string) {
  const n = name.toLowerCase()
  if (n === q) return 100
  if (n.startsWith(q)) return 80
  if (n.includes(q)) return 60
  if (extra.toLowerCase().includes(q)) return 30
  return 0
}

export function Search() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  // "/" focuses search from anywhere
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const hits = useMemo<Hit[]>(() => {
    const query = q.trim().toLowerCase()
    if (!query) return []
    const all: Hit[] = [
      ...db.systemList.map((s) => ({
        kind: 'System' as const,
        name: s.name,
        detail: s.summary,
        href: href('system', s.id),
        score: score(query, s.name, [s.id, s.summary, s.kind, ...(s.instances ?? [])].join(' ')),
      })),
      ...db.domainList.map((d) => ({ kind: 'Domain' as const, name: d.name, detail: d.summary, href: href('domain', d.id), score: score(query, d.name, d.summary) })),
      ...db.teamList.map((t) => ({
        kind: 'Team' as const,
        name: t.name,
        detail: t.summary ?? '',
        href: href('team', t.id),
        score: score(query, t.name, [t.summary, ...(t.contacts ?? []).map((c) => c.name)].join(' ')),
      })),
      ...db.beamlineList.map((b) => ({
        kind: 'Beamline' as const,
        name: `${b.name} – ${b.title}`,
        detail: [b.group, b.pv_prefix].filter(Boolean).join(' · '),
        href: href('beamline', b.id),
        score: Math.max(score(query, b.name, [b.title, b.group, b.pv_prefix, b.summary].join(' ')), score(query, b.title, '')),
      })),
      ...db.glossary.map((t) => ({
        kind: 'Term' as const,
        name: t.term,
        detail: t.definition,
        href: href('glossary'),
        score: score(query, t.term, '') * 0.9,
      })),
    ]
    return all.filter((h) => h.score > 0).sort((a, b) => b.score - a.score).slice(0, 8)
  }, [q])

  const choose = (h: Hit) => {
    go(h.href)
    setQ('')
    setOpen(false)
    input.current?.blur()
  }

  return (
    <div className="search">
      <input
        ref={input}
        value={q}
        placeholder="Search systems, teams…  ( / )"
        onChange={(e) => {
          setQ(e.target.value)
          setSel(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setSel((s) => Math.min(s + 1, hits.length - 1))
          else if (e.key === 'ArrowUp') setSel((s) => Math.max(s - 1, 0))
          else if (e.key === 'Enter' && hits[sel]) choose(hits[sel])
          else if (e.key === 'Escape') {
            setQ('')
            input.current?.blur()
          }
        }}
      />
      {open && q.trim() && (
        <ul className="search-results">
          {hits.length === 0 && <li className="muted">No matches</li>}
          {hits.map((h, i) => (
            <li key={h.kind + h.name} className={i === sel ? 'sel' : ''} onMouseDown={() => choose(h)} onMouseEnter={() => setSel(i)}>
              <span className="kind">{h.kind}</span>
              <strong>{h.name}</strong>
              <span className="detail">{h.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
