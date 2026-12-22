import { score, type Instrument } from './engine'
import type { Data } from './types'

export const localDay = (date: Date) =>
  [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
export function shift(day: string, n: number) {
  const d = new Date(day + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return localDay(d)
}
export type Period = { from: string; to: string; weekly: boolean }
export type Series = {
  name: string
  key: string
  min: number
  max: number
  points: { day: string; value: number | null }[]
  count: number
}
function bounds(i: Instrument) {
  const items = i.items.filter((it) => it.type === 'choice' || it.type === 'slider')
  if (!items.length) return
  const factor = (i.multiplier ?? 1) / (i.aggregation === 'mean' ? items.length : 1)
  const limits = [Math.min, Math.max].map(
    (fn) =>
      factor *
      items.reduce(
        (sum, it) => sum + fn(...(it.values ?? [0, it.max ?? it.options!.length - 1])),
        0,
      ),
  )
  return { min: Math.min(...limits), max: Math.max(...limits) }
}
export function evolution(
  data: Pick<Data, 'assignments' | 'responses'>,
  { from, to, weekly }: Period,
): Series[] {
  if (
    !from ||
    !to ||
    from > to ||
    !Number.isFinite(Date.parse(from)) ||
    !Number.isFinite(Date.parse(to))
  )
    return []
  const bucket = (day: string) =>
    weekly ? shift(day, -((new Date(day + 'T12:00:00').getDay() + 6) % 7)) : day
  const assignments = new Map(data.assignments.map((a) => [a.id, a]))
  const groups = new Map<
    string,
    { instrument: Instrument; values: Map<string, number>; count: number }
  >()
  for (const r of data.responses
    .filter((r) => !r.isDraft)
    .sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt))) {
    const a = assignments.get(r.assignmentId)
    if (!a || !a.showChartToPatient || a.respondentType !== 'patient' || a.groupId || r.participant)
      continue
    const date = new Date(r.submittedAt),
      day = localDay(date)
    if (!Number.isFinite(date.getTime()) || day < from || day > to) continue
    const key = JSON.stringify([a.patientId, a.instrument])
    let value: number
    try {
      value = score(a.instrument, r.answers).total
    } catch {
      continue
    }
    if (!Number.isFinite(value)) continue
    const group = groups.get(key) ?? {
      instrument: a.instrument,
      values: new Map<string, number>(),
      count: 0,
    }
    group.values.set(bucket(day), value)
    group.count++
    groups.set(key, group)
  }
  const results: Series[] = []
  for (const [key, { instrument, values, count }] of groups) {
    const limits = bounds(instrument)
    if (!limits) continue
    const points: Series['points'] = []
    const start = bucket(from)
    const last = bucket(to)
    const step = weekly ? 7 : 1
    const span = (Date.parse(last) - Date.parse(start)) / 86400000
    for (let n = 0; n <= span; n += step) {
      const day = shift(start, n)
      points.push({ day, value: values.get(day) ?? null })
    }
    results.push({ name: instrument.name, key, ...limits, points, count })
  }
  const seen = new Map<string, number>()
  for (const s of results) {
    const n = (seen.get(s.name) ?? 0) + 1
    seen.set(s.name, n)
    if (n > 1) s.name += ' (' + n + ')'
  }
  return results
}
