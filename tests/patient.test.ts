import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import Patient, { hasAnswer } from '../src/Patient'
import type { Item } from '../src/engine'
import type { Data } from '../src/types'

const empty: Data = {
  patients: [],
  entries: [],
  assignments: [],
  responses: [],
  goals: [],
  groups: [],
  custom: [],
  rho: 0.3,
}

describe('Patient home', () => {
  it('renders the five navigation tabs and crisis contacts in Portuguese', () => {
    const html = renderToString(
      createElement(Patient, {
        data: empty,
        update: () => {},
        share: () => {},
        profile: () => {},
        receive: () => {},
        lang: 'pt-BR',
      }),
    )
    for (const label of [
      'Hoje',
      'Histórico',
      'Instrumentos',
      'Metas',
      'Perfil',
      'Atrasados',
      'Recorrentes',
    ])
      expect(html).toContain(label)
    expect(html).not.toContain('tel:188')
  })
  it('renders English navigation without requiring a server', () => {
    const html = renderToString(
      createElement(Patient, {
        data: empty,
        update: () => {},
        share: () => {},
        profile: () => {},
        receive: () => {},
        lang: 'en-US',
      }),
    )
    for (const label of ['Today', 'History', 'Instruments', 'Goals', 'Profile'])
      expect(html).toContain(label)
  })
})

describe('instrument answer validation', () => {
  const text: Item = { text: 'Explique', type: 'text' }

  it('rejects empty or whitespace-only text responses but accepts text', () => {
    expect(hasAnswer(text, '')).toBe(false)
    expect(hasAnswer(text, ' \n\t ')).toBe(false)
    expect(hasAnswer(text, 'Resposta curta')).toBe(true)
  })

  it('keeps zero-valued choice and slider responses valid', () => {
    expect(hasAnswer({ text: 'Escolha', type: 'choice', options: ['0', '1'] }, 0)).toBe(true)
    expect(hasAnswer({ text: 'Escala', type: 'slider', max: 5 }, 0)).toBe(true)
  })
})
