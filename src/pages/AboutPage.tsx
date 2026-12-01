import { db } from '../data/db'
import { href } from '../router'

export function AboutPage() {
  const placeholders = db.systemList.filter((s) => s.placeholder).length
  return (
    <div className="prose narrow">
      <h1>What is {db.site.title}?</h1>
      {(db.site.about ?? '').split(/\n\s*\n/).map((p, i) => (
        <p key={i}>{p}</p>
      ))}

      <h2>How to read it</h2>
      <ul>
        <li>
          <strong>Overview</strong> – the big areas and how they connect.
        </li>
        <li>
          <strong>Area</strong> – the systems inside one area. Faded boxes belong to other areas. Some areas have extra diagrams in tabs.
        </li>
        <li>
          <strong>System</strong> – what it is, who owns it, who to ask, and links to its real docs.
        </li>
        <li>Box colour and the coloured label show the owning team. A "×N" means there are many copies (e.g. one per beamline).</li>
      </ul>

      <h2>Adding or fixing something</h2>
      <p>
        Every box comes from a small YAML file in the <code>data/</code> folder of the repository. To fix an entry, edit its file (the path is shown at the
        bottom of each page). To add a system, copy an existing file in <code>data/systems/</code> and change it.
      </p>

      <h2>Status</h2>
      <p>
        This is an early prototype. {placeholders} of {db.systemList.length} systems are placeholder entries that haven't been checked by their owners yet, so
        treat them as a rough guide. {db.issues.length > 0 && <a href={href('issues')}>There are {db.issues.length} data problems to fix.</a>}
      </p>
      {db.site.feedback_url && (
        <p>
          <a href={db.site.feedback_url} target="_blank" rel="noreferrer">
            Send feedback ↗
          </a>
        </p>
      )}
    </div>
  )
}

export function IssuesPage() {
  return (
    <div className="prose narrow">
      <h1>Data issues</h1>
      {db.issues.length === 0 ? (
        <p>No problems found in the YAML files.</p>
      ) : (
        <ul>
          {db.issues.map((i) => (
            <li key={i}>
              <code>{i}</code>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
