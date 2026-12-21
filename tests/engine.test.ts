import { describe, expect, it } from 'vitest'
import { catalog, score, validate, type Instrument } from '../src/engine'

const custom: Instrument = {
  id: 'test',
  name: 'Test',
  items: [
    { text: 'A', type: 'choice', options: ['0', '1', '2', '3'] },
    { text: 'B', type: 'choice', options: ['0', '1', '2', '3'] },
    { text: 'C', type: 'slider', max: 10 },
    { text: 'D', type: 'text' },
  ],
  reverse: [1],
  subscales: { first: [0, 1] },
  cutoffs: [
    { min: 0, label: 'low' },
    { min: 5, label: 'high' },
  ],
  riskItems: [{ index: 0, above: 1, label: 'risk' }],
}
describe('scoring', () => {
  it('scores reversals, subsets, thresholds and sentinels', () => {
    expect(score(custom, [2, 0, 4, 'hello'])).toMatchObject({
      total: 9,
      severity: 'high',
      rank: 1,
      risks: ['risk'],
      subscales: { first: 5 },
    })
    expect(score({ ...custom, aggregation: 'mean' }, [0, 3, 0, '']).total).toBe(0)
    expect(score(custom, [1, 3, 0, '']).risks).toEqual([])
  })
  it('handles nonconsecutive response weights', () => {
    expect(
      score(
        {
          id: 'x',
          name: 'X',
          items: [{ type: 'choice', text: 'A', options: ['a', 'b', 'c'], values: [0, 2, 4] }],
        },
        [2],
      ).total,
    ).toBe(4)
  })
  it('rejects malformed data', () => {
    expect(validate({ ...custom, reverse: [99] })).toBe(false)
    expect(
      validate({
        ...custom,
        cutoffs: [
          { min: 5, label: 'a' },
          { min: 1, label: 'b' },
        ],
      }),
    ).toBe(false)
    expect(() => score(custom, [0])).toThrow()
    expect(() => score(custom, [4, 1, 0, ''])).toThrow()
    expect(() => score(custom, [0, 1, 11, ''])).toThrow()
    expect(() => score(custom, [0, 1, 0, 2])).toThrow()
  })
  it('scores every seed at minimum and maximum', () => {
    expect(catalog.length).toBeGreaterThanOrEqual(3)
    for (const i of catalog) {
      expect(validate(i)).toBe(true)
      if (i.items.some((it) => it.type === 'multi')) {
        expect(
          score(
            i,
            i.items.map((it) => it.options![0]),
          ).total,
        ).toBe(0)
        continue
      }
      const min = i.items.map((it) => (it.type === 'text' ? '' : 0))
      const max = i.items.map((it) =>
        it.type === 'text' ? '' : it.type === 'choice' ? it.options!.length - 1 : it.max!,
      )
      expect(score(i, min).total).toBeGreaterThanOrEqual(0)
      expect(score(i, max).total).toBeGreaterThan(score(i, min).total)
    }
  })
  it('flags PHQ-9 item 9 even with a low total', () => {
    const i = catalog.find((i) => i.id === 'phq9')!
    const a = Array(9).fill(0)
    a[8] = 1
    expect(score(i, a)).toMatchObject({ total: 1, rank: 0 })
    expect(score(i, a).risks).toHaveLength(1)
    expect(score(i, Array(9).fill(3)).severity).toBe('Grave')
  })
})

describe('published scoring boundaries', () => {
  it('checks PHQ and GAD bands at every total', () => {
    for (const id of ['phq9', 'gad7']) {
      const i = catalog.find((x) => x.id === id)!
      for (let total = 0; total <= i.items.length * 3; total++) {
        let remaining = total
        const answers = i.items.map(() => {
          const v = Math.min(3, remaining)
          remaining -= v
          return v
        })
        const result = score(i, answers)
        expect(result.total).toBe(total)
        expect(result.rank).toBe((i.cutoffs ?? []).filter((c) => c.min <= total).length - 1)
        expect(result.risks.length).toBe(id === 'phq9' && answers[8] > 0 ? 1 : 0)
      }
    }
  })
  it('checks PCL clusters and range', () => {
    const i = catalog.find((x) => x.id === 'pcl5')!
    const result = score(i, Array(20).fill(4))
    expect(result.total).toBe(80)
    expect(result.subscales).toEqual({ B: 20, C: 8, D: 28, E: 24 })
  })
  it('checks weighted reverse scoring', () => {
    const i: Instrument = {
      id: 'reverse',
      name: 'Reverse',
      items: [{ text: 'A', type: 'choice', options: ['a', 'b', 'c'], values: [0, 2, 4] }],
      reverse: [0],
    }
    expect(validate(i)).toBe(true)
    expect([0, 1, 2].map((x) => score(i, [x]).total)).toEqual([4, 2, 0])
  })
})

it('scores MSPSS using one-based responses and domain means', () => {
  const i = catalog.find((x) => x.id === 'mspss')!
  expect(score(i, Array(12).fill(0))).toMatchObject({
    total: 1,
    subscales: { 'Significant Other': 1, Family: 1, Friends: 1 },
  })
  expect(score(i, Array(12).fill(6))).toMatchObject({
    total: 7,
    subscales: { 'Significant Other': 7, Family: 7, Friends: 7 },
  })
  const a = Array(12).fill(0)
  a[0] = 6
  expect(score(i, a).subscales['Significant Other']).toBe(2.5)
})

it('rejects inconsistent scoring rules and exercises fallback scoring', () => {
  expect(validate({ ...custom, reverse: [3] })).toBe(false)
  expect(
    validate({
      ...custom,
      items: [{ text: 'A', type: 'choice', options: ['a', 'b'], values: [0, 1, 2] }],
    }),
  ).toBe(false)
  expect(
    validate({ ...custom, items: [{ text: 'A', type: 'slider', max: 5, values: [0, 1] }] }),
  ).toBe(false)
  const base: Instrument = {
    id: 'z',
    name: 'Z',
    items: [{ text: 'A', type: 'choice', options: ['a', 'b', 'c'], values: [0, 1, 4] }],
  }
  expect(validate({ ...base, reverse: [0] })).toBe(false)
  expect(validate({ ...base, subscaleCutoffs: { missing: [{ min: 0, label: 'x' }] } })).toBe(false)
  expect(
    validate({
      ...base,
      subscales: { a: [0] },
      subscaleCutoffs: {
        a: [
          { min: 2, label: 'x' },
          { min: 1, label: 'y' },
        ],
      },
    }),
  ).toBe(false)
  expect(
    score(
      { ...base, subscales: { a: [0] }, subscaleCutoffs: { a: [{ min: 5, label: 'high' }] } },
      [1],
    ).subscaleSeverity.a,
  ).toBe('Sem faixa definida')
  expect(score({ ...base, aggregation: 'mean', multiplier: 2 }, [2]).total).toBe(8)
  expect(
    score({ id: 'txt', name: 'Text', aggregation: 'mean', items: [{ text: 'A', type: 'text' }] }, [
      '',
    ]).total,
  ).toBe(0)
  expect(() => score(custom, [1.5, 0, 0, ''])).toThrow()
  expect(() => score(custom, [-1, 0, 0, ''])).toThrow()
})
it('scores AUDIT nonuniform final questions', () => {
  const i = catalog.find((x) => x.id === 'audit')!
  expect(score(i, Array(10).fill(0)).total).toBe(0)
  expect(score(i, [4, 4, 4, 4, 4, 4, 4, 4, 2, 2])).toMatchObject({ total: 40, rank: 3 })
  expect(score(i, [0, 0, 0, 0, 0, 0, 0, 0, 1, 1]).total).toBe(4)
})
it('rejects malformed schema and mismatched option weights', () => {
  expect(validate(null)).toBe(false)
  expect(
    validate({
      id: 'x',
      name: 'X',
      items: [{ text: 'A', type: 'choice', options: ['a', 'b'], values: [0, 1, 2] }],
    }),
  ).toBe(false)
  expect(
    validate({
      id: 'x',
      name: 'X',
      items: [{ text: 'A', type: 'slider', max: 5, values: [0, 1] }],
    }),
  ).toBe(false)
})

it('preserves multiple LEC endorsements without calculating a score', () => {
  const i = catalog.find((x) => x.id === 'lec5')!
  expect(i.items).toHaveLength(17)
  const answers = i.items.map(() => 'Happened to me | Witnessed it')
  expect(score(i, answers)).toMatchObject({ total: 0, rank: -1, risks: [], subscales: {} })
  expect(() => score(i, [...answers.slice(1), 1])).toThrow()
  expect(() => score(i, [...answers.slice(1), 'unknown'])).toThrow()
  expect(() => score(i, [...answers.slice(1), 'Happened to me | Happened to me'])).toThrow()
  expect(validate({ ...i, reverse: [0] })).toBe(false)
})
