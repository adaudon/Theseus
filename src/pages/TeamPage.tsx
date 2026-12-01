import { useMemo } from 'react'
import { Contacts, EditFooter, Links, Logo, Section, SystemCard } from '../components/Bits'
import { Graph } from '../components/Graph'
import { db } from '../data/db'
import { useDetailed } from '../detail'
import { systemsGraph } from '../graph'
import { NotFound } from './NotFound'

export function TeamPage({ id }: { id: string }) {
  const t = db.teams.get(id)
  const systems = db.systemsOwnedBy(id)
  const [detailed] = useDetailed()
  const g = useMemo(() => systemsGraph(systems.map((s) => s.id), { detailed }), [id, detailed])
  if (!t) return <NotFound what={`team "${id}"`} />

  return (
    <>
      <div className="page-head">
        <h1>
          <Logo logo={t.logo} name={t.name} color={t.color} size={48} />
          <span className="team-tag big" style={{ background: t.color }}>
            {t.name}
          </span>
        </h1>
        {t.summary && <p className="lead">{t.summary}</p>}
        {t.placeholder && <span className="badge b-placeholder">Placeholder – needs checking</span>}
      </div>
      <div className="two-col">
        <Section title="People to contact">
          <Contacts list={t.contacts} />
        </Section>
        <Section title="Links">
          <Links links={t.links} />
        </Section>
      </div>
      {systems.length > 1 && <Graph nodes={g.nodes} edges={g.edges} height={380} detailToggle />}
      <h2>Looks after ({systems.length})</h2>
      <div className="cards">
        {systems.map((s) => (
          <SystemCard key={s.id} s={s} />
        ))}
      </div>
      <EditFooter file={t._file} />
    </>
  )
}
