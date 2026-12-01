import type { ReactNode } from 'react'
import { db, reviewStatus } from '../data/db'
import type { Contact, System, Team } from '../data/types'

/** Logo image if there is one, otherwise a coloured initials badge so every entry still looks finished. */
export function Logo({ logo, name, color, size = 40 }: { logo?: string; name: string; color?: string; size?: number }) {
  const url = db.logo(logo)
  if (url) return <img className="logo" src={url} alt={`${name} logo`} style={{ width: size, height: size }} />
  const initials = name
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
  return (
    <span className="logo initials" style={{ width: size, height: size, background: color ?? '#888', fontSize: size * 0.4 }} aria-hidden>
      {initials}
    </span>
  )
}
import { href } from '../router'

export function TeamChip({ team }: { team: Team }) {
  return (
    <a className="team-tag" style={{ background: team.color }} href={href('team', team.id)}>
      {team.name}
    </a>
  )
}

export function Badges({ s }: { s: System }) {
  const r = reviewStatus(s)
  return (
    <div className="badges">
      {s.kind && <span className="badge">{s.kind}</span>}
      <span className={`badge ${s.public ? 'b-public' : 'b-internal'}`}>{s.public ? 'Public (GitHub)' : 'Internal'}</span>
      <span className={`badge review-${r.state}`}>{r.label}</span>
      {s.placeholder && (
        <span className="badge b-placeholder" title="This entry is a first guess and hasn't been checked by the owners yet">
          Placeholder – needs checking
        </span>
      )}
    </div>
  )
}

export function Contacts({ list }: { list?: Contact[] }) {
  if (!list?.length) return <p className="muted">No contacts listed.</p>
  return (
    <ul className="plain">
      {list.map((c) => (
        <li key={c.name}>
          <strong>{c.email ? <a href={`mailto:${c.email}`}>{c.name}</a> : c.name}</strong>
          {c.role ? <span className="muted"> — {c.role}</span> : null}
        </li>
      ))}
    </ul>
  )
}

const LINK_LABELS: Record<string, string> = { repo: 'Repository', docs: 'Documentation', wiki: 'Wiki', tutorial: 'Tutorial', chat: 'Chat channel', issues: 'Issue tracker', website: 'Website' }

export function Links({ links }: { links?: Record<string, string> }) {
  const entries = Object.entries(links ?? {}).filter(([, v]) => v)
  if (!entries.length) return <p className="muted">No links yet.</p>
  return (
    <ul className="plain links">
      {entries.map(([k, v]) => (
        <li key={k}>
          <a href={v} target="_blank" rel="noreferrer">
            {LINK_LABELS[k] ?? k.charAt(0).toUpperCase() + k.slice(1)} ↗
          </a>
          <span className="muted url">{v.replace(/^https?:\/\//, '')}</span>
        </li>
      ))}
    </ul>
  )
}

export function SystemCard({ s }: { s: System }) {
  return (
    <a className="card" href={href('system', s.id)} style={{ borderLeftColor: db.teamColor(s) }}>
      <span className="card-head">
        <Logo logo={s.logo} name={s.name} color={db.teamColor(s)} size={28} />
        <strong>{s.name}</strong>
      </span>
      {s.instances?.length ? <span className="node-count">×{s.instances.length}</span> : null}
      <span className="muted small">{s.summary}</span>
    </a>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

export function EditFooter({ file }: { file: string }) {
  const edit = db.editUrl(file)
  const fb = db.site.feedback_url
  return (
    <div className="edit-footer muted small">
      Source: <code>{file}</code>
      {edit && (
        <>
          {' · '}
          <a href={edit} target="_blank" rel="noreferrer">
            Edit this entry ↗
          </a>
        </>
      )}
      {fb && (
        <>
          {' · '}
          <a href={fb} target="_blank" rel="noreferrer">
            Something wrong or missing? ↗
          </a>
        </>
      )}
    </div>
  )
}
