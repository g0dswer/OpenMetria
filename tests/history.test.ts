import { describe, expect, it } from 'vitest'
import { historyWindow, HISTORY_ROW_HEIGHT } from '../src/VirtualHistory'

describe('history window', () => {
  it('renders a bounded range for large histories', () => {
    const range = historyWindow(10000, 500 * HISTORY_ROW_HEIGHT, 464)
    expect(range).toEqual({ start: 497, end: 507 })
    expect(range.end - range.start).toBeLessThan(15)
  })
  it('handles empty and short histories and the end of a list', () => {
    expect(historyWindow(0, 0, 464)).toEqual({ start: 0, end: 0 })
    expect(historyWindow(2, 0, 464)).toEqual({ start: 0, end: 2 })
    expect(historyWindow(100, 99 * HISTORY_ROW_HEIGHT, 464)).toEqual({ start: 96, end: 100 })
    const range = historyWindow(4, 10000, 464)
    expect(range).toEqual({ start: 4, end: 4 })
  })
})
