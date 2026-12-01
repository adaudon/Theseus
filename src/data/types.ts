export interface Contact {
  name: string
  role?: string
  email?: string
}

export interface Connection {
  /** id of a system (or, for domains, a domain) */
  id: string
  /** short description of how/why, shown on the arrow */
  how?: string
  /**
   * Which way the arrow points.
   * in   (default) – the other system feeds into this one (e.g. a library into the app using it)
   * out  – this system sends/writes to the other one
   * both – two-way (e.g. commands one way, status back)
   */
  direction?: 'in' | 'out' | 'both'
}

export interface DiagramRef {
  title: string
  description?: string
  /**
   * mermaid         – text file in data/diagrams (*.mmd)
   * image           – png/jpg/svg in data/diagrams
   * capability-map  – generated from capabilities.yaml + systems' `provides`
   */
  type: 'mermaid' | 'image' | 'capability-map'
  file?: string
}

export interface Domain {
  id: string
  name: string
  summary: string
  color?: string
  logo?: string
  connects_to?: Connection[]
  diagrams?: DiagramRef[]
  placeholder?: boolean
  _file: string
}

export interface Team {
  id: string
  name: string
  summary?: string
  color?: string
  logo?: string
  contacts?: Contact[]
  links?: Record<string, string>
  placeholder?: boolean
  _file: string
}

export interface System {
  id: string
  name: string
  domain: string
  summary: string
  description?: string
  kind?: string
  /** file in data/logos/ or a full URL */
  logo?: string
  owners?: string[]
  contacts?: Contact[]
  links?: Record<string, string>
  connects_to?: Connection[]
  /** capability ids this system provides (see capabilities.yaml) */
  provides?: string[]
  /** for template systems that exist many times, e.g. one per beamline */
  instances?: string[]
  /** true if the code/docs are public (GitHub); false/absent = internal (GitLab) */
  public?: boolean
  last_reviewed?: string
  review_every_months?: number
  /** true while the entry is a best guess that nobody has checked yet */
  placeholder?: boolean
  diagrams?: DiagramRef[]
  /** 'detail' = supporting system, hidden in the simple view */
  tier?: 'main' | 'detail'
  /** id of the system this is part of (e.g. an app inside a monorepo) */
  part_of?: string
  /** audience ids (audiences.yaml) – kinds of people who use this directly */
  audiences?: string[]
  /** where it is used: one beamline, groups of beamlines, or everywhere */
  scope?: Scope
  /** how it's built: tools and libraries in groups, shown as a tree */
  stack?: StackGroup[]
  _file: string
}

export interface Scope {
  level: 'facility' | 'group' | 'beamline'
  groups?: string[]
  beamlines?: string[]
  /** e.g. "Rolling out – eventually all beamlines" */
  note?: string
}

export interface StackItem {
  name: string
  /** one line for someone who's never heard of it */
  what?: string
  /** only when there's an unusual/non-obvious reason for using it */
  note?: string
  url?: string
  /** id of a system in Theseus, if this is one (makes it clickable) */
  system?: string
  /** names of other items in this stack that this one runs (e.g. CI runs the linter) */
  runs?: string[]
  /** names of other items in this stack that this one includes/sets up */
  includes?: string[]
  children?: StackItem[]
}

export interface StackGroup {
  group: string
  what?: string
  items: StackItem[]
}

export interface Audience {
  id: string
  name: string
  summary?: string
}

export interface Capability {
  id: string
  name: string
  group: string
  summary?: string
}

export interface Site {
  title: string
  tagline: string
  about?: string
  feedback_url?: string
  repo_url?: string
  default_review_months?: number
}

export interface Beamline {
  id: string
  name: string
  /** what the beamline is for, e.g. "Macromolecular crystallography" */
  title: string
  /** science group / village, e.g. MX */
  group?: string
  summary?: string
  /** EPICS PV prefix, e.g. BL03I */
  pv_prefix?: string
  status?: string
  /** system ids used on this beamline */
  uses?: string[]
  contacts?: Contact[]
  links?: Record<string, string>
  logo?: string
  placeholder?: boolean
  _file: string
}

export interface GlossaryTerm {
  term: string
  definition: string
  /** optional system id to link to */
  see?: string
  example?: string
}
