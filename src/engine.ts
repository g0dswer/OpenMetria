import Ajv from 'ajv'
import schema from '../instruments/schema.json'

export type Item = {
  text: string
  type: 'choice' | 'slider' | 'text' | 'multi'
  options?: string[]
  max?: number
  values?: number[]
}
export type Instrument = {
  id: string
  name: string
  items: Item[]
  lang?: 'pt-BR' | 'en-US'
  version?: number
  reference?: string
  license?: string
  instructions?: string
  reverse?: number[]
  subscales?: Record<string, number[]>
  multiplier?: number
  cutoffs?: { min: number; label: string }[]
  riskItems?: { index: number; above: number; label: string }[]
  aggregation?: 'sum' | 'mean'
  adaptation?: boolean
  subscaleCutoffs?: Record<string, { min: number; label: string }[]>
}

export const instrumentSchema = schema
const ajv = new Ajv({ allErrors: true, strict: false })
const check = ajv.compile(instrumentSchema)
export function validate(x: unknown): boolean {
  if (!check(x)) return false
  const i = x as Instrument
  const indices = [
    ...(i.reverse ?? []),
    ...Object.values(i.subscales ?? {}).flat(),
    ...(i.riskItems ?? []).map((r) => r.index),
  ]
  if (indices.some((n) => n >= i.items.length || ['text', 'multi'].includes(i.items[n].type)))
    return false
  if (
    i.items.some(
      (it) => it.values && (it.type !== 'choice' || it.values.length !== it.options?.length),
    )
  )
    return false
  if (
    (i.reverse ?? []).some(
      (n) =>
        i.items[n].values &&
        !i.items[n].values!.every((v, j, a) => v + a[a.length - 1 - j] === a[0] + a[a.length - 1]),
    )
  )
    return false
  if (
    Object.entries(i.subscaleCutoffs ?? {}).some(
      ([key, cuts]) =>
        !i.subscales?.[key] || cuts.some((v, n, a) => n > 0 && v.min <= a[n - 1].min),
    )
  )
    return false
  return !(i.cutoffs ?? []).some((v, n, a) => n > 0 && v.min <= a[n - 1].min)
}
export function score(i: Instrument, answers: (number | string)[]) {
  if (!validate(i) || answers.length !== i.items.length)
    throw new Error('Instrumento ou respostas inválidos')
  const raw = i.items.map((it, n) => {
    const a = answers[n]
    if (it.type === 'multi') {
      if (typeof a !== 'string') throw new Error('Resposta inválida')
      const selected = a.split(' | ')
      if (
        new Set(selected).size !== selected.length ||
        selected.some((x) => !it.options!.includes(x))
      )
        throw new Error('Resposta inválida')
      return 0
    }
    if (it.type === 'text') {
      if (typeof a !== 'string') throw new Error('Resposta inválida')
      return 0
    }
    const max = it.type === 'choice' ? it.options!.length - 1 : it.max!
    if (typeof a !== 'number' || !Number.isInteger(a) || a < 0 || a > max)
      throw new Error('Resposta inválida')
    const values = it.values ?? Array.from({ length: max + 1 }, (_, j) => j)
    return (i.reverse ?? []).includes(n)
      ? values[0] + values[values.length - 1] - values[a]
      : values[a]
  })
  const aggregate = (nums: number[]) =>
    (nums.reduce((a, b) => a + b, 0) / (i.aggregation === 'mean' ? Math.max(nums.length, 1) : 1)) *
    (i.multiplier ?? 1)
  const total = aggregate(raw.filter((_, n) => !['text', 'multi'].includes(i.items[n].type)))
  const cuts = i.cutoffs ?? []
  let rank = -1,
    severity = 'Sem faixa definida'
  cuts.forEach((c, n) => {
    if (total >= c.min) {
      rank = n
      severity = c.label
    }
  })
  const risks = (i.riskItems ?? []).filter((r) => raw[r.index] > r.above).map((r) => r.label)
  const subscales = Object.fromEntries(
    Object.entries(i.subscales ?? {}).map(([k, v]) => [k, aggregate(v.map((n) => raw[n]))]),
  )
  const subscaleSeverity = Object.fromEntries(
    Object.entries(i.subscaleCutoffs ?? {}).map(([key, cuts]) => [
      key,
      cuts.filter((c) => subscales[key] >= c.min).at(-1)?.label ?? 'Sem faixa definida',
    ]),
  )
  return { total, severity, risks, subscales, rank, subscaleSeverity }
}
const files = import.meta.glob(['../instruments/*.json', '!../instruments/schema.json'], {
  eager: true,
  import: 'default',
})
export const catalog: Instrument[] = Object.values(files).filter(validate) as Instrument[]
