import { useEffect, useState } from 'react'

// Small view preferences shared by every graph and remembered between visits.
function makePref<T extends string>(key: string, fallback: T) {
  const listeners = new Set<() => void>()
  let current: T = (() => {
    try {
      return (localStorage.getItem(key) as T | null) ?? fallback
    } catch {
      return fallback
    }
  })()
  return function usePref(): [T, (v: T) => void] {
    const [value, setValue] = useState(current)
    useEffect(() => {
      const f = () => setValue(current)
      listeners.add(f)
      return () => {
        listeners.delete(f)
      }
    }, [])
    const set = (v: T) => {
      current = v
      try {
        localStorage.setItem(key, v)
      } catch {
        /* private mode etc. – fine */
      }
      listeners.forEach((l) => l())
    }
    return [value, set]
  }
}

const useDetailPref = makePref<'simple' | 'detailed'>('theseus.detail', 'simple')

export function useDetailed(): [boolean, (v: boolean) => void] {
  const [v, set] = useDetailPref()
  return [v === 'detailed', (d) => set(d ? 'detailed' : 'simple')]
}

export const useStackLayout = makePref<'radial' | 'tree'>('theseus.stackLayout', 'radial')
