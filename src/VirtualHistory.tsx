import { useEffect, useRef, useState, type ReactNode } from 'react'

export const HISTORY_ROW_HEIGHT = 116
export function historyWindow(count: number, scrollTop: number, height: number) {
  const start = Math.max(0, Math.min(Math.floor(scrollTop / HISTORY_ROW_HEIGHT) - 3, count))
  const end = Math.min(
    count,
    Math.ceil((Math.max(0, scrollTop) + Math.max(height, 0)) / HISTORY_ROW_HEIGHT) + 3,
  )
  return { start, end: Math.max(start, end) }
}

export function VirtualHistory<T extends { id: string }>({
  items,
  render,
  label,
  resetKey,
}: {
  items: T[]
  render: (item: T) => ReactNode
  label: string
  resetKey: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [scroll, setScroll] = useState(0)
  const [height, setHeight] = useState(464)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.scrollTop = 0
    setScroll(0)
  }, [resetKey])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(() => setHeight(el.clientHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const { start, end } = historyWindow(items.length, scroll, height)
  return (
    <div
      ref={ref}
      className="pt-virtual-history"
      tabIndex={0}
      role="region"
      aria-label={label}
      onScroll={(e) => setScroll(e.currentTarget.scrollTop)}
    >
      <div style={{ height: items.length * HISTORY_ROW_HEIGHT, position: 'relative' }}>
        {items.slice(start, end).map((item, i) => (
          <div
            key={item.id}
            className="pt-virtual-row"
            style={{ top: (start + i) * HISTORY_ROW_HEIGHT, height: HISTORY_ROW_HEIGHT }}
          >
            {render(item)}
          </div>
        ))}
      </div>
    </div>
  )
}
