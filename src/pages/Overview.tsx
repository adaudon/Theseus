import { useMemo } from 'react'
import { Graph } from '../components/Graph'
import { TeamChip } from '../components/Bits'
import { db } from '../data/db'
import { overviewGraph } from '../graph'
import { href } from '../router'

export function Overview() {
  const g = useMemo(() => overviewGraph(), [])
  return (
    <>
      <div className="page-head">
        <h1>{db.site.title}</h1>
        <p className="lead">{db.site.tagline}</p>
        <p className="muted">
          Click an area to see the systems inside it, then click a system for owners, contacts and links to its docs.{' '}
          <a href={href('about')}>What is this?</a>
        </p>
      </div>

      <Graph nodes={g.nodes} edges={g.edges} height={420} />

      <h2>Areas</h2>
      <div className="cards">
        {db.domainList.map((d) => (
          <a key={d.id} className="card" href={href('domain', d.id)} style={{ borderLeftColor: d.color }}>
            <strong>{d.name}</strong>
            <span className="muted small">{d.summary}</span>
            <span className="small">{db.systemsIn(d.id).length} systems</span>
          </a>
        ))}
      </div>

      <h2>
        Beamlines <a className="small" href={href('beamlines')} style={{ fontWeight: 400 }}>see all →</a>
      </h2>
      <div className="chips">
        {db.beamlineList.map((b) => (
          <a key={b.id} className="badge bl" href={href('beamline', b.id)} title={b.title}>
            {b.name} <span className="muted">{b.title}</span>
          </a>
        ))}
      </div>

      <h2>Teams</h2>
      <div className="chips">
        {db.teamList.map((t) => (
          <TeamChip key={t.id} team={t} />
        ))}
      </div>
    </>
  )
}
