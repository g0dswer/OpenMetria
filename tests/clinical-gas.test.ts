import { describe, expect, it } from 'vitest'
import { gasTScore, distribution } from '../src/gas'
describe('GAS and group statistics', () => {
  it('computes weighted GAS with correlated goals', () => {
    expect(gasTScore([{ level: 0, weight: 1 }])).toBe(50)
    expect(gasTScore([{ level: 2, weight: 1 }])).toBe(70)
    expect(
      gasTScore([
        { level: 1, weight: 2 },
        { level: -1, weight: 1 },
      ]),
    ).toBeCloseTo(50 + 10 / Math.sqrt(6.2))
    expect(
      gasTScore(
        [
          { level: 1, weight: 1 },
          { level: 1, weight: 1 },
        ],
        1,
      ),
    ).toBe(60)
  })
  it('rejects invalid inputs', () => {
    expect(() => gasTScore([])).toThrow()
    expect(() => gasTScore([{ level: 1, weight: 0 }])).toThrow()
    expect(() => gasTScore([{ level: 1, weight: 1 }], -1)).toThrow()
  })
  it('interpolates group quartiles', () => {
    expect(distribution([1, 2, 3, 4])).toEqual({
      count: 4,
      mean: 2.5,
      q1: 1.75,
      median: 2.5,
      q3: 3.25,
    })
  })
})

describe('GAS boundaries', () => {
  it('handles independent and perfectly correlated goals', () => {
    expect(
      gasTScore(
        [
          { level: -2, weight: 1 },
          { level: 2, weight: 1 },
        ],
        0,
      ),
    ).toBe(50)
    expect(
      gasTScore(
        [
          { level: 2, weight: 3 },
          { level: 2, weight: 1 },
        ],
        1,
      ),
    ).toBe(70)
    expect(gasTScore([{ level: -2, weight: 2 }])).toBe(30)
  })
  it('rejects non-finite and out-of-range parameters', () => {
    for (const rho of [NaN, Infinity, 1.1])
      expect(() => gasTScore([{ level: 0, weight: 1 }], rho)).toThrow()
    for (const weight of [0, -1, NaN, Infinity])
      expect(() => gasTScore([{ level: 0, weight }])).toThrow()
    expect(() => gasTScore([{ level: 3 as 2, weight: 1 }])).toThrow()
    expect(() => gasTScore([{ level: 0.5 as 1, weight: 1 }])).toThrow()
  })
  it('handles single and invalid group values', () => {
    expect(distribution([4])).toEqual({ count: 1, mean: 4, q1: 4, median: 4, q3: 4 })
    expect(() => distribution([])).toThrow()
    expect(() => distribution([NaN])).toThrow()
  })
})
