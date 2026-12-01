import { useMemo } from 'react'
import { Badges, Contacts, EditFooter, Links, Logo, Section, SystemCard, TeamChip } from '../components/Bits'
import { Diagram } from '../components/Diagram'
import { Graph } from '../components/Graph'
import { db } from '../data/db'
import type { StackItem } from '../data/types'
import { useDetailed, useStackLayout } from '../detail'
import { stackGraph, systemsGraph } from '../graph'
import { href } from '../router'
import { NotFound } from './NotFound'

export function SystemPage({ id }: { id: string }) {
  const s = db.systems.get(id)
  const [detailed] = useDetailed()
  const g = useMemo(() => systemsGraph([id], { neighbours: true, highlight: id, detailed }), [id, detailed])
  const [stackLayout, setStackLayout] = useStackLayout()
  const stack = useMemo(() => stackGraph(id, stackLayout), [id, stackLayout])
  if (!s) return <NotFound what={`system "${id}"`} />

  const usedBy = db.usedBy(s.id)
  const beamlines = db.beamlinesUsing(s.id)
  const parts = db.partsOf(s.id)
  const parent = s.part_of ? db.systems.get(s.part_of) : undefined
  const audiences = (s.audiences ?? []).map((a) => db.audiences.get(a)).filter((a) => !!a)
  const scope = db.scopeLabel(s)
  const notes: { name: string; note: string }[] = []
  const collect = (items: StackItem[] = []): void =>
    items.forEach((i) => {
      if (i.note) notes.push({ name: i.name, note: i.note })
      collect(i.children)
    })
  for (const g of s.stack ?? []) collect(g.items)
  const owners = (s.owners ?? []).map((o) => db.teams.get(o)).filter((t) => !!t)
  const caps = (s.provides ?? []).map((p) => db.capabilities.find((c) => c.id === p)).filter((c) => !!c)
  // fall back to the owning teams' contacts if the system has none of its own
  const contacts = s.contacts?.length ? s.contacts : owners.flatMap((t) => t!.contacts ?? [])

  return (
    <>
    <div className="system-layout">
      <div className="system-main">
        <div className="page-head">
          <h1>
            <Logo logo={s.logo} name={s.name} color={db.teamColor(s)} size={48} />
            {s.name}
            {s.instances?.length ? <span className="node-count big">×{s.instances.length}</span> : null}
          </h1>
          <p className="lead">{s.summary}</p>
          <Badges s={s} />
          {(scope || parent) && (
            <div className="badges">
              {scope && (
                <span className="badge b-scope" title="Where this is used">
                  {scope}
                  {s.scope?.note ? ` — ${s.scope.note}` : ''}
                </span>
              )}
              {parent && (
                <a className="badge b-scope" href={href('system', parent.id)}>
                  Part of {parent.name}
                </a>
              )}
            </div>
          )}
        </div>

        {s.description && (
          <div className="prose">
            {s.description.split(/\n\s*\n/).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        )}

        {audiences.length > 0 && (
          <Section title="Who uses it directly">
            <ul className="plain">
              {audiences.map((a) => (
                <li key={a!.id}>
                  👤 <strong>{a!.name}</strong>
                  {a!.summary && <span className="muted small"> — {a!.summary}</span>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="Where to find out more">
          <Links links={s.links} />
        </Section>

        <Section title="Owned by">
          {owners.length ? (
            <div className="chips">
              {owners.map((t) => (
                <TeamChip key={t!.id} team={t!} />
              ))}
            </div>
          ) : (
            <p className="muted">No owner listed.</p>
          )}
        </Section>

        <Section title="People to contact">
          <Contacts list={contacts} />
        </Section>

        {s.instances?.length ? (
          <Section title={`Instances (${s.instances.length})`}>
            <div className="chips">
              {s.instances.map((i) => (
                <span key={i} className="badge">
                  {i}
                </span>
              ))}
            </div>
          </Section>
        ) : null}

        {parts.length > 0 && (
          <Section title={`Contains (${parts.length})`}>
            <div className="cards">
              {parts.map((p) => (
                <SystemCard key={p.id} s={p} />
              ))}
            </div>
          </Section>
        )}

        {caps.length > 0 && (
          <Section title="Provides">
            <ul className="plain">
              {caps.map((c) => (
                <li key={c!.id}>
                  {c!.name} <span className="muted small">({c!.group})</span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {beamlines.length > 0 && (
          <Section title={`Used on beamlines (${beamlines.length})`}>
            <div className="chips">
              {beamlines.map((b) => (
                <a key={b.id} className="badge bl" href={href('beamline', b.id)} title={b.title}>
                  {b.name}
                </a>
              ))}
            </div>
          </Section>
        )}

        <Section title="Area">
          <a href={href('domain', s.domain)}>{db.domains.get(s.domain)?.name ?? s.domain}</a>
        </Section>

        <EditFooter file={s._file} />
      </div>

      <div className="system-side">
        <Graph nodes={g.nodes} edges={g.edges} height={460} detailToggle />

        <Section title={`Uses (${s.connects_to?.length ?? 0})`}>
          <ConnList items={(s.connects_to ?? []).map((c) => ({ id: c.id, how: c.how }))} />
        </Section>
        <Section title={`Used by (${usedBy.length})`}>
          <ConnList items={usedBy.map((u) => ({ id: u.system.id, how: u.how }))} />
        </Section>

        {(s.diagrams ?? []).map((d, i) => (
          <Section key={i} title={d.title}>
            <Diagram d={d} />
          </Section>
        ))}
      </div>
    </div>

    {stack.nodes.length > 0 && (
      <section className="section">
        <h2>How it's built</h2>
        <p className="muted small">
          The main tools and libraries, grouped by what they're for. Hover for a one-line explanation; boxes with → are systems in Theseus you can click
          into. Dashed arrows show one tool running or including another. <span className="node-flag note">!</span> marks an unusual choice with a reason worth knowing.
        </p>
        <Graph
          nodes={stack.nodes}
          edges={stack.edges}
          height={stack.height}
          toolbar={
            <div className="seg" role="group" aria-label="Layout">
              <button className={stackLayout === 'radial' ? 'on' : ''} onClick={() => setStackLayout('radial')}>
                Mind map
              </button>
              <button className={stackLayout === 'tree' ? 'on' : ''} onClick={() => setStackLayout('tree')}>
                Tree
              </button>
            </div>
          }
        />
        {notes.length > 0 && (
          <>
            <h3 style={{ marginTop: 16 }}>Worth knowing</h3>
            <ul className="notes-list">
              {notes.map((n) => (
                <li key={n.name}>
                  <strong>{n.name}</strong> — {n.note}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    )}
    </>
  )
}

function ConnList({ items }: { items: { id: string; how?: string }[] }) {
  if (!items.length) return <p className="muted">None listed.</p>
  return (
    <ul className="plain conns">
      {items.map(({ id, how }) => {
        const t = db.systems.get(id)
        return (
          <li key={id}>
            <span className="dot" style={{ background: t ? db.teamColor(t) : '#888' }} />
            {t ? <a href={href('system', id)}>{t.name}</a> : <span className="error-text">{id} (unknown)</span>}
            {how && <span className="muted small"> — {how}</span>}
          </li>
        )
      })}
    </ul>
  )
}
