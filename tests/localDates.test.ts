import { describe, expect, it } from 'vitest'
import {
  formatLocalDate,
  isOverdueDate,
  localDay,
  localDayFromTimestamp,
  localizeEmotion,
} from '../src/localDates'

describe('local calendar dates', () => {
  it('groups instants by the device local calendar day', () => {
    const instant = new Date(2027, 0, 1, 23, 39)
    expect(localDayFromTimestamp(instant.toISOString())).toBe('2027-01-01')
  })

  it('formats date-only values as local dates in the selected language', () => {
    const localDate = new Date(2027, 0, 2)
    expect(formatLocalDate('2027-01-02', 'pt-BR')).toBe(localDate.toLocaleDateString('pt-BR'))
    expect(formatLocalDate('2027-01-02', 'en-US')).toBe(localDate.toLocaleDateString('en-US'))
  })

  it('keeps a due date active for its full local calendar day', () => {
    const dueTodayLate = new Date(2027, 0, 1, 23, 59)
    const dueTomorrow = new Date(2027, 0, 2, 0, 0)
    expect(isOverdueDate('2027-01-01', dueTodayLate)).toBe(false)
    expect(isOverdueDate('2027-01-02', dueTodayLate)).toBe(false)
    expect(isOverdueDate('2027-01-01', dueTomorrow)).toBe(true)
    expect(isOverdueDate('invalid', dueTodayLate)).toBe(false)
    expect(localDay(dueTodayLate)).toBe('2027-01-01')
  })

  it('translates stored Portuguese emotion names for English labels', () => {
    expect(localizeEmotion('Alegria', 'en-US')).toBe('Joy')
    expect(localizeEmotion('Joy', 'en-US')).toBe('Joy')
    expect(localizeEmotion('Alegria', 'pt-BR')).toBe('Alegria')
  })
})
