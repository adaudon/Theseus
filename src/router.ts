import { useEffect, useState } from 'react'

// Hash routing (#/system/blueapi) so the static build works on any host
// without server-side rewrite rules, and every view has a shareable link.

export function useRoute(): string[] {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const onChange = () => {
      setHash(window.location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return hash
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean)
    .map(decodeURIComponent)
}

export const href = (...parts: string[]) => '#/' + parts.map(encodeURIComponent).join('/')

export function go(h: string) {
  window.location.hash = h.replace(/^#/, '')
}
