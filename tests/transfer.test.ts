import { expect, test } from 'vitest'
import { empty, merge, encode, decode, seal, open, derive } from '../src/vault'
import { catalog, score } from '../src/engine'
import type { Assignment, Answer } from '../src/types'
const instrument = catalog.find((i) => i.id === 'phq9')!
const a: Assignment = {
  instrument,
  patientId: 'p',
  id: 'assigned',
  respondentType: 'patient',
  showChartToPatient: false,
}
const r: Answer = {
  id: 'answer',
  assignmentId: a.id,
  patientId: 'self',
  submittedAt: new Date().toISOString(),
  isDraft: false,
  patientNote: 'ação 🌿',
  answers: [0, 0, 0, 0, 0, 0, 0, 0, 2],
}
for (const visible of [false, true])
  test('encrypted fragment roundtrip, visibility ' + visible, async () => {
    const p = { kind: 'assign', assignments: [{ ...a, showChartToPatient: visible }] }
    const link = encode(await seal(p, await derive('pin-1234')))
    const patient = merge(
      empty(),
      (await open(decode('https://example.test/' + link), 'pin-1234')).value,
    )
    expect(patient.assignments).toEqual(p.assignments)
    const result = merge(patient, { kind: 'return', responses: [r] })
    expect(result.responses[0]).toEqual({ ...r, patientId: 'p' })
    expect(score(a.instrument, result.responses[0].answers).risks.length).toBe(1)
    expect(merge(result, { kind: 'return', responses: [r] }).responses).toHaveLength(1)
  })
test('unmatched response rejected, local rules prevail', () => {
  expect(() => merge(empty(), { kind: 'return', responses: [r] })).toThrow()
  const data = { ...empty(), assignments: [a] }
  const next = merge(data, {
    kind: 'return',
    assignments: [{ ...a, showChartToPatient: true }],
    responses: [{ ...r, patientId: 'wrong' }],
  })
  expect(next.assignments[0].showChartToPatient).toBe(false)
  expect(next.responses[0].patientId).toBe('p')
  expect(() => merge(data, { kind: 'return', responses: [{ ...r, answers: [99] }] })).toThrow()
})
