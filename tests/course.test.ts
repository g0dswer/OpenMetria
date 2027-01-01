import { describe, expect, it } from 'vitest'
import {
  active,
  band,
  buildBrief,
  clip,
  dayEnd,
  dayStart,
  labelLanes,
  monthTicks,
  moodPoints,
  rangeStart,
  signed,
  sleepDays,
  toDay,
  validDay,
} from '../src/course'
import { empty, initial, merge, schema } from '../src/vault'
import type { Entry } from '../src/types'

const entry = (id: string, at: Date, extra: Partial<Entry> = {}): Entry => ({
  id,
  patientId: 'p',
  timestamp: at.toISOString(),
  kind: 'mood',
  emotions: [],
  ...extra,
})

describe('calendar days', () => {
  it('round trips every day of a year in the local time zone', () => {
    for (let i = 0; i < 366; i++) {
      const day = toDay(new Date(2028, 0, 1 + i, 12))
      expect(toDay(dayStart(day))).toBe(day)
      expect(toDay(dayEnd(day) - 1)).toBe(day)
    }
  })
  it('rejects impossible dates', () => {
    expect(validDay('2028-02-29')).toBe(true)
    expect(validDay('2027-02-29')).toBe(false)
    expect(validDay('2027-13-01')).toBe(false)
  })
  it('clamps calendar month ranges', () => {
    expect(toDay(rangeStart(3, new Date(2027, 4, 31, 9).getTime()))).toBe('2027-02-28')
    expect(toDay(rangeStart(12, new Date(2027, 0, 1, 9).getTime()))).toBe('2026-01-01')
    expect(toDay(rangeStart(12, new Date(2028, 1, 29, 9).getTime()))).toBe('2027-02-28')
  })
  it('places ticks on month starts and limits their number', () => {
    const ticks = monthTicks(dayStart('2026-01-01'), dayStart('2027-01-01'), 6)
    expect(ticks[0]).toBe(dayStart('2026-01-01'))
    expect(ticks.length).toBeLessThanOrEqual(6)
    expect(ticks.every((v) => toDay(v).endsWith('-01'))).toBe(true)
  })
})

describe('mood course', () => {
  it('treats both limits of the euthymic band as inside', () => {
    expect([-1.5, -1, 0, 1, 1.5].map(band)).toEqual(['low', 'even', 'even', 'even', 'high'])
  })
  it('formats signed values', () => {
    expect(signed(0.5, 'pt-BR')).toBe('+0,5')
    expect(signed(-3, 'en-US')).toBe('−3')
    expect(signed(-0.04, 'pt-BR')).toBe('0')
  })
  it('never converts the five-face score to oscillation', () => {
    const at = new Date(2026, 5, 1, 12)
    const rows = [
      entry('face', at, { moodScore: 4 }),
      entry('zero', at, { polarity: 0 }),
      entry('sleep', at, { sleepHours: 4 }),
      entry('rpd', at, { kind: 'rpd', polarity: 1 }),
      entry('old', new Date(2024, 1, 1), { polarity: 1 }),
    ]
    const points = moodPoints(rows, dayStart('2026-01-01'), dayEnd('2026-12-31'))
    expect(points.map((p) => p.id)).toEqual(['zero', 'sleep'])
  })
  it('keeps the latest sleep record of each day', () => {
    const points = moodPoints(
      [
        entry('b', new Date(2026, 5, 1, 20), { sleepHours: 7 }),
        entry('a', new Date(2026, 5, 1, 8), { sleepHours: 4 }),
        entry('c', new Date(2026, 5, 2, 8), { sleepHours: 0 }),
      ],
      dayStart('2026-01-01'),
      dayEnd('2026-12-31'),
    )
    expect(sleepDays(points).map((p) => p.sleepHours)).toEqual([7, 0])
  })
  it('clips spans and includes the whole last day', () => {
    const from = dayStart('2026-02-01'),
      to = dayStart('2026-03-01')
    expect(clip({ start: '2026-01-01', end: '2026-02-01' }, from, to)).toEqual({
      from,
      to: dayEnd('2026-02-01'),
    })
    expect(clip({ start: '2026-01-01', end: '2026-01-31' }, from, to)).toBeUndefined()
    expect(clip({ start: '2026-02-10' }, from, to)?.to).toBe(to)
    expect(clip({ start: '2026-04-01' }, from, to)).toBeUndefined()
    expect(active({ start: '2026-01-01', end: '2026-01-31' }, '2026-01-31')).toBe(true)
    expect(active({ start: '2026-01-01', end: '2026-01-31' }, '2026-02-01')).toBe(false)
  })
  it('separates labels that would overlap and reuses free lanes', () => {
    expect(
      labelLanes([
        { x: 0, width: 50 },
        { x: 20, width: 50 },
        { x: 90, width: 50 },
      ]),
    ).toEqual([0, 1, 0])
  })
})

describe('assistant text', () => {
  const now = new Date(2026, 11, 31, 12).getTime()
  const input = {
    points: moodPoints(
      [
        entry('1', new Date(2026, 11, 30, 9), { polarity: 2, sleepHours: 4, note: 'SEGREDO' }),
        entry('2', new Date(2026, 11, 29, 9), { polarity: -1, sleepHours: 8 }),
      ],
      0,
      now,
    ),
    episodes: [
      { id: 'e', patientId: 'p', kind: 'hypomanic' as const, start: '2026-12-21', note: 'SEGREDO' },
    ],
    medications: [
      { id: 'm', patientId: 'p', name: 'Quetiapina', dose: '50 mg', start: '2026-12-01' },
    ],
    scores: [{ name: 'PHQ-9', time: now, total: 7, severity: 'Leve' }],
    question: '',
  }
  const from = rangeStart(3, now)
  it('summarizes with relative dates and leaves notes and calendar dates out', () => {
    const text = buildBrief(input, from, now, 'pt-BR')
    expect(text).toContain('humor n=2, média +0,5, mín. −1, máx. +2')
    expect(text).toContain('sono n=2, média 6 h, registros abaixo de 5 h: 1')
    expect(text).toContain('Hipomaníaco: dia -10 até o momento')
    expect(text).toContain('Quetiapina 50 mg: dia -30 até o momento')
    expect(text).toContain('dia 0: PHQ-9 7 (Leve)')
    expect(text).not.toContain('SEGREDO')
    expect(text).not.toMatch(/2026|Formulação/)
  })
  it('counts each night once when its records straddle a 30-day block', () => {
    const points = moodPoints(
      [
        entry('a', new Date(2026, 11, 1, 9), { sleepHours: 2, polarity: 1 }),
        entry('b', new Date(2026, 11, 1, 15), { sleepHours: 8, polarity: 3 }),
      ],
      from,
      now,
    )
    expect(sleepDays(points).map((p) => p.sleepHours)).toEqual([8])
    const rows = buildBrief({ ...input, points }, from, now, 'pt-BR')
      .split('\n')
      .filter((l) => l.includes('sono n='))
    expect(rows).toHaveLength(1)
    expect(rows[0]).toContain('humor n=2, média +2')
    expect(rows[0]).toContain('sono n=1, média 8 h, registros abaixo de 5 h: 0')
  })
  it('covers every day of the period exactly once', () => {
    const points = moodPoints(
      Array.from({ length: 400 }, (_, i) =>
        entry(String(i), new Date(2026, 11, 31 - i, 9), { sleepHours: 6, polarity: 0 }),
      ),
      rangeStart(12, now),
      now,
    )
    const text = buildBrief({ ...input, points }, rangeStart(12, now), now, 'pt-BR')
    const sum = (re: RegExp) => [...text.matchAll(re)].reduce((n, m) => n + Number(m[1]), 0)
    expect(sum(/humor n=(\d+)/g)).toBe(points.length)
    expect(sum(/sono n=(\d+)/g)).toBe(sleepDays(points).length)
  })
  it('adds the formulation only when given', () => {
    const formulation = {
      id: 'f',
      patientId: 'p',
      updatedAt: new Date(now).toISOString(),
      presenting: 'Insônia',
      predisposing: '',
      precipitating: '',
      perpetuating: '',
      protective: '',
      plan: '',
    }
    expect(buildBrief({ ...input, formulation }, from, now, 'pt-BR')).toContain(
      'Problemas atuais: Insônia',
    )
  })
})

describe('vault compatibility', () => {
  it('opens a version 1 vault written before the new collections', () => {
    const old = JSON.parse(JSON.stringify(initial))
    for (const mode of ['patient', 'clinician'])
      for (const key of ['episodes', 'medications', 'formulations']) delete old[mode][key]
    old.clinician.entries = [entry('e', new Date(), { moodScore: 3 })]
    const opened = schema.parse(old)
    expect(opened.clinician.episodes).toEqual([])
    expect(opened.clinician.medications).toEqual([])
    expect(opened.clinician.formulations).toEqual([])
    expect(opened.clinician.entries[0].moodScore).toBe(3)
  })
  it('rejects out of range values and inverted spans', () => {
    const load = (patch: object) =>
      schema.safeParse({ ...initial, clinician: { ...empty(), ...patch } }).success
    const e = entry('e', new Date())
    expect(load({ entries: [{ ...e, polarity: 5, sleepHours: 24 }] })).toBe(true)
    expect(load({ entries: [{ ...e, polarity: 5.5 }] })).toBe(false)
    expect(load({ entries: [{ ...e, sleepHours: 25 }] })).toBe(false)
    const m = { id: 'm', patientId: 'p', name: 'x', dose: '', start: '2026-02-02' }
    expect(load({ medications: [m] })).toBe(true)
    expect(load({ medications: [{ ...m, end: '2026-02-01' }] })).toBe(false)
    expect(load({ medications: [{ ...m, start: '2026-02-30' }] })).toBe(false)
  })
  it('imports oscillation and sleep as patient records', () => {
    const d = {
      ...empty(),
      patients: [
        { id: 'p', name: 'x', demand: '', tags: [], active: true, createdAt: '2026-01-01' },
      ],
    }
    const e = entry('e', new Date(), { polarity: -2, sleepHours: 6, recordedBy: 'clinician' })
    const [got] = merge(d, { kind: 'return', entries: [e] }, 'p').entries
    expect(got).toMatchObject({ patientId: 'p', polarity: -2, sleepHours: 6 })
    expect(got.recordedBy).toBeUndefined()
  })
})
