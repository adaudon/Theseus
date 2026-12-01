import { useMemo } from 'react'
import { Diagram } from '../components/Diagram'
import { Graph } from '../components/Graph'
import { EditFooter, Logo, SystemCard, TeamChip } from '../components/Bits'
import { db } from '../data/db'
import { useDetailed } from '../detail'
import { systemsGraph } from '../graph'
import { href } from '../router'
import { NotFound } from './NotFound'

export function DomainPage({ id, tab }: { id: string; tab?: string }) {
  const d = db.domains.get(id)
  const systems = d ? db.systemsIn(d.id) : []
  const [detailed] = useDetailed()
  const g = useMemo(() => systemsGraph(systems.map((s) => s.id), { neighbours: true, detailed }), [id, detailed])
  if (!d) return <NotFound what={`area "${id}"`} />

  const diagrams = d.diagrams ?? []
  const active = tab !== undefined ? Number(tab) : -1
  const teams = [...new Set(systems.flatMap((s) => s.owners ?? []))].map((t) => db.teams.get(t)).filter((t) => !!t)

  return (
    <>
      <div className="page-head">
        <h1>
          <Logo logo={d.logo} name={d.name} color={d.color} size={48} />
          {d.name}
        </h1>
        <p className="lead">{d.summary}</p>
      </div>

      {diagrams.length > 0 && (
        <div className="tabs">
          <a className={active === -1 ? 'active' : ''} href={href('domain', d.id)}>
            Connections
          </a>
          {diagrams.map((dg, i) => (
            <a key={i} className={active === i ? 'active' : ''} href={href('domain', d.id, 'diagram', String(i))}>
              {dg.title}
            </a>
          ))}
        </div>
      )}

      {active === -1 || !diagrams[active] ? (
        <>
          <Graph nodes={g.nodes} edges={g.edges} height={600} detailToggle />
          <p className="muted small">
            Arrows show what flows into what (↔ = both ways). Faded boxes are in other areas. Colour = owning team. 👤 = people who use it directly. Switch to Detailed for supporting systems and the libraries things are built with.
          </p>
        </>
      ) : (
        <Diagram d={diagrams[active]} />
      )}

      <h2>Teams in this area</h2>
      <div className="chips">
        {teams.map((t) => (
          <TeamChip key={t!.id} team={t!} />
        ))}
      </div>

      <h2>Systems ({systems.length})</h2>
      <div className="cards">
        {systems.map((s) => (
          <SystemCard key={s.id} s={s} />
        ))}
      </div>
      <EditFooter file={d._file} />
    </>
  )
}
