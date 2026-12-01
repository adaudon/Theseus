import { useMemo } from 'react'
import { Contacts, EditFooter, Links, Logo, Section, SystemCard } from '../components/Bits'
import { Graph } from '../components/Graph'
import { db } from '../data/db'
import type { Beamline } from '../data/types'
import { useDetailed } from '../detail'
import { systemsGraph } from '../graph'
import { href } from '../router'
import { NotFound } from './NotFound'

const GROUP_COLORS = ['#2a78d6', '#1f9e74', '#d6762a', '#9a4fd0', '#c43d5a', '#3a9fb4']
function groupColor(group?: string) {
  const groups = [...new Set(db.beamlineList.map((b) => b.group ?? 'Other'))].sort()
  return GROUP_COLORS[groups.indexOf(group ?? 'Other') % GROUP_COLORS.length]
}

export function BeamlinesPage() {
  const groups = new Map<string, Beamline[]>()
  for (const b of db.beamlineList) groups.set(b.group ?? 'Other', [...(groups.get(b.group ?? 'Other') ?? []), b])

  return (
    <>
      <div className="page-head">
        <h1>Beamlines</h1>
        <p className="lead">The experimental stations around the ring, and the software each one runs.</p>
        <p className="muted small">
          Each beamline's hardware is exposed through EPICS under its own PV prefix (e.g. <code>BL03I</code>). See the{' '}
          <a href={href('glossary')}>glossary</a> if PVs and IOCs are new to you.
        </p>
      </div>
      {[...groups.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([group, list]) => (
          <div key={group}>
            <h2>{group}</h2>
            <div className="cards">
              {list.map((b) => (
                <a key={b.id} className="card" href={href('beamline', b.id)} style={{ borderLeftColor: groupColor(b.group) }}>
                  <span className="card-head">
                    <Logo logo={b.logo} name={b.name} color={groupColor(b.group)} size={28} />
                    <strong>{b.name}</strong>
                    {b.pv_prefix && <code className="small">{b.pv_prefix}</code>}
                  </span>
                  <span className="small">{b.title}</span>
                  <span className="muted small">{(b.uses ?? []).length} systems</span>
                </a>
              ))}
            </div>
          </div>
        ))}
    </>
  )
}

export function BeamlinePage({ id }: { id: string }) {
  const b = db.beamlines.get(id)
  const [detailed] = useDetailed()
  const software = b ? db.softwareOn(b) : []
  const g = useMemo(() => systemsGraph(software.map((x) => x.system.id), { detailed }), [id, detailed])
  if (!b) return <NotFound what={`beamline "${id}"`} />

  return (
    <>
      <div className="page-head">
        <h1>
          <Logo logo={b.logo} name={b.name} color={groupColor(b.group)} size={48} />
          {b.name}
          <span className="muted" style={{ fontWeight: 400 }}>
            {b.title}
          </span>
        </h1>
        {b.summary && <p className="lead">{b.summary}</p>}
        <div className="badges">
          {b.group && <span className="badge">{b.group}</span>}
          {b.status && <span className="badge">{b.status}</span>}
          {b.placeholder && <span className="badge b-placeholder">Placeholder – needs checking</span>}
        </div>
      </div>

      {b.pv_prefix && (
        <div className="callout">
          <strong>EPICS PV prefix: </strong>
          <code>{b.pv_prefix}</code>
          <span className="muted small">
            {' '}
            — this beamline's process variables (PVs) start with <code>{b.pv_prefix}-</code>, e.g. <code>{b.pv_prefix}-MO-SAMP-01:X</code>.{' '}
            <a href={href('glossary')}>What's a PV?</a>
          </span>
        </div>
      )}

      <h2>Software on {b.name}</h2>
      {software.length > 1 && <Graph nodes={g.nodes} edges={g.edges} height={480} detailToggle />}
      <div className="cards" style={{ marginTop: 12 }}>
        {software.map(({ system, via, note }) => (
          <div key={system.id} className="card-wrap">
            <SystemCard s={system} />
            {(via !== 'listed' || note) && (
              <div className="muted small card-note">
                {via === 'facility' ? 'Facility-wide' : via === 'group' ? `For all ${b.group} beamlines` : via === 'beamline' ? 'Beamline-specific' : ''}
                {note ? `${via !== 'listed' ? ' · ' : ''}${note}` : ''}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="two-col">
        <Section title="People to contact">
          <Contacts list={b.contacts} />
        </Section>
        <Section title="Links">
          <Links links={b.links} />
        </Section>
      </div>
      <EditFooter file={b._file} />
    </>
  )
}

export function GlossaryPage() {
  return (
    <div className="prose narrow">
      <h1>Glossary</h1>
      <p className="muted">Jargon you'll see around Diamond's software, in plain English.</p>
      <dl className="glossary">
        {db.glossary.map((t) => (
          <div key={t.term} id={`term-${t.term}`}>
            <dt>{t.term}</dt>
            <dd>
              {t.definition}
              {t.example && (
                <div className="small muted">
                  Example: <code>{t.example}</code>
                </div>
              )}
              {t.see && db.systems.get(t.see) && (
                <div className="small">
                  See <a href={href('system', t.see)}>{db.systems.get(t.see)!.name}</a>
                </div>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <EditFooter file="data/glossary.yaml" />
    </div>
  )
}
