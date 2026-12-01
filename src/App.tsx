import { Search } from './components/Search'
import { db } from './data/db'
import { AboutPage, IssuesPage } from './pages/AboutPage'
import { BeamlinePage, BeamlinesPage, GlossaryPage } from './pages/BeamlinePages'
import { DomainPage } from './pages/DomainPage'
import { NotFound } from './pages/NotFound'
import { Overview } from './pages/Overview'
import { SystemPage } from './pages/SystemPage'
import { TeamPage } from './pages/TeamPage'
import { href, useRoute } from './router'

function crumbs(route: string[]): { label: string; href: string }[] {
  const out = [{ label: 'Overview', href: href() }]
  const [kind, id] = route
  if (kind === 'domain') out.push({ label: db.domains.get(id)?.name ?? id, href: href('domain', id) })
  if (kind === 'system') {
    const s = db.systems.get(id)
    if (s) out.push({ label: db.domains.get(s.domain)?.name ?? s.domain, href: href('domain', s.domain) })
    out.push({ label: s?.name ?? id, href: href('system', id) })
  }
  if (kind === 'team') out.push({ label: db.teams.get(id)?.name ?? id, href: href('team', id) })
  if (kind === 'beamlines' || kind === 'beamline') out.push({ label: 'Beamlines', href: href('beamlines') })
  if (kind === 'beamline') out.push({ label: db.beamlines.get(id)?.name ?? id, href: href('beamline', id) })
  if (kind === 'glossary') out.push({ label: 'Glossary', href: href('glossary') })
  if (kind === 'about') out.push({ label: 'About', href: href('about') })
  if (kind === 'issues') out.push({ label: 'Data issues', href: href('issues') })
  return out
}

export function App() {
  const route = useRoute()
  const [kind, id, , tab] = route

  let page
  if (!kind) page = <Overview />
  else if (kind === 'domain' && id) page = <DomainPage id={id} tab={tab} />
  else if (kind === 'system' && id) page = <SystemPage id={id} />
  else if (kind === 'team' && id) page = <TeamPage id={id} />
  else if (kind === 'beamlines') page = <BeamlinesPage />
  else if (kind === 'beamline' && id) page = <BeamlinePage id={id} />
  else if (kind === 'glossary') page = <GlossaryPage />
  else if (kind === 'about') page = <AboutPage />
  else if (kind === 'issues') page = <IssuesPage />
  else page = <NotFound />

  const trail = crumbs(route)

  return (
    <>
      <header className="topbar">
        <a className="brand" href={href()}>
          <span className="logo">◈</span> {db.site.title}
        </a>
        <nav className="crumbs">
          {trail.map((c, i) => (
            <span key={c.href}>
              {i > 0 && <span className="sep">›</span>}
              {i === trail.length - 1 ? <span>{c.label}</span> : <a href={c.href}>{c.label}</a>}
            </span>
          ))}
        </nav>
        <Search />
        <a className="toplink" href={href('beamlines')}>
          Beamlines
        </a>
        <a className="toplink" href={href('glossary')}>
          Glossary
        </a>
        <a className="toplink" href={href('about')}>
          About
        </a>
        {db.issues.length > 0 && (
          <a className="toplink warn" href={href('issues')} title="Problems found in the YAML data">
            ⚠ {db.issues.length}
          </a>
        )}
      </header>
      <main>{page}</main>
    </>
  )
}
