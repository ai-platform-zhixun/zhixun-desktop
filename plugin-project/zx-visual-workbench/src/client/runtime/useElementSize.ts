/**
 * Element measurement hook for chart sizing. Uses ResizeObserver when the
 * runtime provides it and falls back to the parent client size.
 */

import { useEffect, useRef, useState } from 'react'

export function useElementSize(): [React.RefObject<HTMLDivElement>, { width: number; height: number }] {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const node = ref.current
    if (node === null) return
    const measure = (): void => {
      // The canvas scales its scene after layout. Chart dimensions belong to the unscaled card.
      const width = node.offsetWidth
      const height = node.offsetHeight
      setSize(prev => (prev.width === width && prev.height === height ? prev : { width, height }))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return [ref, size]
}
