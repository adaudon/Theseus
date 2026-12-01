import { load as loadYaml } from 'js-yaml'
import type { Audience, Beamline, Capability, Domain, GlossaryTerm, Site, System, Team } from './types'

// Everything under /data is bundled at build time. Editing a YAML file while
// `npm run dev` is running reloads the page with the new data.
const rawYaml = import.meta.glob('/data/**/*.yaml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rawMermaid = import.meta.glob('/data/diagrams/*.mmd', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const imageUrls = import.meta.glob('/data/diagrams/*.{png,jpg,jpeg,svg,webp,gif}', { query: '?url', import: 'default', eager: true }) as Record<string, string>

const logoUrls = import.meta.glob('/data/logos/*.{png,jpg,jpeg,svg,webp,gif}', { query: '?url', import: 'default', eager: true }) as Record<string, string>

const issues: string[] = []

function parse(path: string): any {
  try {
    return loadYaml(rawYaml[path])
  } catch (e: any) {
    issues.push(`${path.slice(1)}: YAML error – ${e.message}`)
    return null
  }
}

const systems = new Map<string, System>()
const teams = new Map<string, Team>()
const domains = new Map<string, Domain>()
const beamlines = new Map<string, Beamline>()
let glossary: GlossaryTerm[] = []
let audiences: Audience[] = []
let capabilities: Capability[] = []
let site: Site = { title: 'Theseus', tagline: '' }

function add<T extends { id: string; _file: string }>(map: Map<string, T>, kind: string, path: string, obj: any) {
  if (!obj || typeof obj !== 'object') return
  if (!obj.id) {
    issues.push(`${path.slice(1)}: missing "id"`)
    return
  }
  if (map.has(obj.id)) issues.push(`${path.slice(1)}: duplicate ${kind} id "${obj.id}" (also in ${map.get(obj.id)!._file})`)
  map.set(obj.id, { ...obj, _file: path.slice(1) })
}

for (const path of Object.keys(rawYaml).sort()) {
  const obj = parse(path)
  if (path.startsWith('/data/systems/')) add(systems, 'system', path, obj)
  else if (path.startsWith('/data/teams/')) add(teams, 'team', path, obj)
  else if (path.startsWith('/data/domains/')) add(domains, 'domain', path, obj)
  else if (path.startsWith('/data/beamlines/')) add(beamlines, 'beamline', path, obj)
  else if (path === '/data/audiences.yaml') audiences = (obj ?? []) as Audience[]
  else if (path === '/data/glossary.yaml') glossary = ((obj ?? []) as GlossaryTerm[]).sort((a, b) => a.term.localeCompare(b.term))
  else if (path === '/data/capabilities.yaml') capabilities = (obj ?? []) as Capability[]
  else if (path === '/data/site.yaml') site = { ...site, ...(obj ?? {}) }
}

// ---- validation: broken references are shown on the "Data issues" page ----
const capIds = new Set(capabilities.map((c) => c.id))
const audienceMap = new Map(audiences.map((a) => [a.id, a]))
for (const s of systems.values()) {
  const where = `${s._file}`
  if (!s.name) issues.push(`${where}: missing "name"`)
  if (!s.summary) issues.push(`${where}: missing "summary"`)
  if (!domains.has(s.domain)) issues.push(`${where}: unknown domain "${s.domain}"`)
  for (const o of s.owners ?? []) if (!teams.has(o)) issues.push(`${where}: unknown owner team "${o}"`)
  for (const c of s.connects_to ?? []) if (!systems.has(c.id)) issues.push(`${where}: connects_to unknown system "${c.id}"`)
  for (const p of s.provides ?? []) if (!capIds.has(p)) issues.push(`${where}: provides unknown capability "${p}"`)
  checkDiagrams(where, s.diagrams)
  checkLogo(where, s.logo)
  if (s.part_of && !systems.has(s.part_of)) issues.push(`${where}: part_of unknown system "${s.part_of}"`)
  for (const a of s.audiences ?? []) if (!audienceMap.has(a)) issues.push(`${where}: unknown audience "${a}" (see data/audiences.yaml)`)
  for (const b of s.scope?.beamlines ?? []) if (!beamlines.has(b)) issues.push(`${where}: scope lists unknown beamline "${b}"`)
  const names = new Set<string>()
  const refs: string[] = []
  const walk = (items: { name: string; system?: string; runs?: string[]; includes?: string[]; children?: any[] }[] = []): void =>
    items.forEach((i) => {
      names.add(i.name.toLowerCase())
      refs.push(...(i.runs ?? []), ...(i.includes ?? []))
      if (i.system && !systems.has(i.system)) issues.push(`${where}: stack item "${i.name}" links to unknown system "${i.system}"`)
      walk(i.children)
    })
  for (const g of s.stack ?? []) walk(g.items)
  for (const r of refs) if (!names.has(r.toLowerCase())) issues.push(`${where}: stack runs/includes "${r}", which isn't an item in this stack`)
  for (const c of s.connects_to ?? []) if (c.direction && !['in', 'out', 'both'].includes(c.direction)) issues.push(`${where}: direction must be in, out or both (got "${c.direction}")`)
}
for (const b of beamlines.values()) {
  for (const u of b.uses ?? []) if (!systems.has(u)) issues.push(`${b._file}: uses unknown system "${u}"`)
  checkLogo(b._file, b.logo)
}
for (const t of teams.values()) checkLogo(t._file, t.logo)
for (const g of glossary) if (g.see && !systems.has(g.see)) issues.push(`data/glossary.yaml: "${g.term}" links to unknown system "${g.see}"`)
function checkLogo(where: string, logo?: string) {
  if (logo && !/^https?:/.test(logo) && !logoUrls[`/data/logos/${logo}`]) issues.push(`${where}: logo "${logo}" not found in data/logos`)
}
for (const d of domains.values()) {
  for (const c of d.connects_to ?? []) if (!domains.has(c.id)) issues.push(`${d._file}: connects_to unknown domain "${c.id}"`)
  checkDiagrams(d._file, d.diagrams)
  checkLogo(d._file, d.logo)
}
function checkDiagrams(where: string, list: System['diagrams']) {
  for (const dg of list ?? []) {
    if (dg.type === 'mermaid' && !rawMermaid[`/data/diagrams/${dg.file}`]) issues.push(`${where}: diagram file "${dg.file}" not found in data/diagrams`)
    if (dg.type === 'image' && !imageUrls[`/data/diagrams/${dg.file}`]) issues.push(`${where}: image "${dg.file}" not found in data/diagrams`)
  }
}

// ---- colours ----
const PALETTE = ['#2a78d6', '#d6762a', '#1f9e74', '#9a4fd0', '#c43d5a', '#3a9fb4', '#8a8a2a', '#5b6bd6']
const teamList = [...teams.values()].sort((a, b) => a.name.localeCompare(b.name))
teamList.forEach((t, i) => {
  if (!t.color) t.color = PALETTE[i % PALETTE.length]
})
;[...domains.values()].forEach((d, i) => {
  if (!d.color) d.color = PALETTE[(i + 3) % PALETTE.length]
})

// ---- query helpers ----
export const db = {
  site,
  systems,
  teams,
  domains,
  capabilities,
  beamlines,
  glossary,
  issues,
  beamlineList: [...beamlines.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
  systemList: [...systems.values()].sort((a, b) => a.name.localeCompare(b.name)),
  teamList,
  domainList: [...domains.values()],

  systemsIn(domainId: string) {
    return this.systemList.filter((s) => s.domain === domainId)
  },
  systemsOwnedBy(teamId: string) {
    return this.systemList.filter((s) => s.owners?.includes(teamId))
  },
  /** systems that list `id` in their connects_to */
  usedBy(id: string) {
    return this.systemList
      .filter((s) => s.connects_to?.some((c) => c.id === id))
      .map((s) => ({ system: s, how: s.connects_to!.find((c) => c.id === id)!.how }))
  },
  audiences: audienceMap,
  isMain(s: System) {
    return s.tier !== 'detail' && !s.part_of
  },
  /** other systems whose tech stack includes an item with this name */
  stackUsers(name: string, except?: string) {
    const has = (items: { name: string; children?: any[] }[] = []): boolean =>
      items.some((i) => i.name.toLowerCase() === name.toLowerCase() || has(i.children))
    return this.systemList.filter((s) => s.id !== except && (s.stack ?? []).some((g) => has(g.items)))
  },
  partsOf(id: string) {
    return this.systemList.filter((s) => s.part_of === id)
  },
  /** Software on a beamline: listed in its `uses`, plus systems whose scope covers it. */
  softwareOn(b: Beamline) {
    const out = new Map<string, { system: System; via: 'listed' | 'beamline' | 'group' | 'facility'; note?: string }>()
    for (const id of b.uses ?? []) {
      const s = systems.get(id)
      if (s) out.set(id, { system: s, via: 'listed', note: s.scope?.note })
    }
    for (const s of this.systemList) {
      const sc = s.scope
      if (out.has(s.id) || !sc) continue
      if (sc.level === 'facility') out.set(s.id, { system: s, via: 'facility', note: sc.note })
      else if (sc.level === 'group' && b.group && sc.groups?.includes(b.group)) out.set(s.id, { system: s, via: 'group', note: sc.note })
      else if (sc.beamlines?.includes(b.id)) out.set(s.id, { system: s, via: 'beamline', note: sc.note })
    }
    return [...out.values()]
  },
  beamlinesUsing(systemId: string) {
    return this.beamlineList.filter((b) => this.softwareOn(b).some((x) => x.system.id === systemId))
  },
  scopeLabel(s: System) {
    const sc = s.scope
    if (!sc) return undefined
    if (sc.level === 'facility') return 'All beamlines'
    if (sc.level === 'group') return `${(sc.groups ?? []).join(', ')} beamlines`
    return `${(sc.beamlines ?? []).map((b) => beamlines.get(b)?.name ?? b).join(', ')} only`
  },
  logo(logo?: string) {
    if (!logo) return undefined
    return /^https?:/.test(logo) ? logo : logoUrls[`/data/logos/${logo}`]
  },
  teamColor(s: System) {
    const t = s.owners?.[0] ? teams.get(s.owners[0]) : undefined
    return t?.color ?? '#888'
  },
  mermaid(file: string) {
    return rawMermaid[`/data/diagrams/${file}`]
  },
  image(file: string) {
    return imageUrls[`/data/diagrams/${file}`]
  },
  editUrl(file: string) {
    return site.repo_url ? `${site.repo_url.replace(/\/$/, '')}/blob/main/${file}` : undefined
  },
}

export type ReviewStatus = { state: 'ok' | 'due' | 'unknown'; label: string }

export function reviewStatus(s: System): ReviewStatus {
  if (!s.last_reviewed) return { state: 'unknown', label: 'Never reviewed' }
  const last = new Date(s.last_reviewed)
  if (isNaN(last.getTime())) return { state: 'unknown', label: `Bad date "${s.last_reviewed}"` }
  const months = s.review_every_months ?? site.default_review_months ?? 6
  const due = new Date(last)
  due.setMonth(due.getMonth() + months)
  const fmt = last.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  return due < new Date()
    ? { state: 'due', label: `Review overdue (last ${fmt})` }
    : { state: 'ok', label: `Reviewed ${fmt}` }
}
