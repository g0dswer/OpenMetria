import { describe, expect, it } from 'vitest'
import { catalog, score, validate } from '../src/engine'

describe('formulários em português brasileiro', () => {
  it('mantém versões separadas e pontuações esperadas', () => {
    for (const [id, count] of [
      ['phq9', 9],
      ['gad7', 7],
    ] as const) {
      const original = catalog.find((item) => item.id === id)!
      const translated = catalog.find((item) => item.id === id + '-br')!
      expect(original.lang).toBe('en-US')
      expect(translated.lang).toBe('pt-BR')
      expect(validate(translated)).toBe(true)
      expect(translated.items).toHaveLength(count)
      expect(translated.items.every((item) => item.options?.length === 4)).toBe(true)
      expect(score(translated, Array(count).fill(3)).total).toBe(count * 3)
    }
  })

  it('sinaliza o item 9 do PHQ-9 mesmo com escore baixo', () => {
    const instrument = catalog.find((item) => item.id === 'phq9-br')!
    const answers = Array(9).fill(0)
    answers[8] = 1
    expect(score(instrument, answers)).toMatchObject({ total: 1, rank: 0 })
    expect(score(instrument, answers).risks).toHaveLength(1)
  })
})
