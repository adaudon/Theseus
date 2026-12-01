import { href } from '../router'

export function NotFound({ what }: { what?: string }) {
  return (
    <div className="page-head">
      <h1>Not found</h1>
      <p className="lead">Couldn't find {what ?? 'that page'}.</p>
      <a href={href()}>Back to the overview</a>
    </div>
  )
}
