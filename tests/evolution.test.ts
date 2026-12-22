import { it, expect } from 'vitest'
import { catalog } from '../src/engine'
import { evolution } from '../src/evolution'
import { evolutionPDF } from '../src/evolutionPDF'
import type { Answer, Assignment } from '../src/types'
const a: Assignment = {
  id: 'a',
  patientId: 'self',
  instrument: catalog.find((x) => x.id === 'anxiety-log')!,
  respondentType: 'patient',
  showChartToPatient: true,
}
const period = { from: '2026-08-02', to: '2026-08-17', weekly: true }
function answer(day: number, value: number, assignmentId = 'a'): Answer {
  return {
    id: String(day),
    patientId: 'self',
    assignmentId,
    isDraft: false,
    patientNote: 'recado privado',
    submittedAt: new Date(2026, 7, day, 23, 59).toISOString(),
    answers: [value, 'texto privado'],
  }
}
it('groups local calendar weeks, clips boundary weeks and keeps zero distinct from missing', () => {
  const responses = [
    answer(18, 99),
    answer(17, 0),
    answer(4, 43),
    answer(3, 53),
    answer(2, 39),
    answer(1, 55),
  ]
  const [s] = evolution({ assignments: [a], responses }, period)
  expect(s.points.map((p) => p.value)).toEqual([39, 43, null, 0])
  expect(s.count).toBe(4)
  expect(s.max).toBe(100)
  const [daily] = evolution({ assignments: [a], responses }, { ...period, weekly: false })
  expect(daily.points).toHaveLength(16)
  expect(daily.points[1].value).toBe(53)
  const pdf = evolutionPDF([s, daily], period, 'pt-BR')
  expect(pdf.getNumberOfPages()).toBe(2)
  expect(pdf.output()).not.toMatch(/privado|texto privado|recado privado/)
})
it('excludes hidden forms, informants, groups, incomplete answers and drafts', () => {
  for (const x of [
    { showChartToPatient: false },
    { respondentType: 'informant' as const },
    { groupId: 'group' },
    {},
  ]) {
    expect(
      evolution(
        {
          assignments: [{ ...a, ...x }],
          responses: [{ ...answer(4, 22), isDraft: !Object.keys(x).length }, answer(6, 101)],
        },
        period,
      ),
    ).toEqual([])
  }
})
it('keeps instrument versions and subjects separate across assignments', () => {
  const assignments = [
    a,
    { ...a, id: 'b' },
    { ...a, id: 'c', patientId: 'other' },
    { ...a, id: 'd', instrument: { ...a.instrument, version: 2 } },
  ]
  const responses = assignments.map((x, i) => answer(i + 3, i, x.id))
  expect(evolution({ assignments, responses }, period).map((s) => s.count)).toEqual([2, 1, 1])
})
