import type { Entry, Episode, EpisodeKind, Formulation, Medication } from './types'

export const SHORT_SLEEP = 5
export const DAY = 86400000
type Lang = 'pt-BR' | 'en-US'

const pad = (n: number) => String(n).padStart(2, '0')
/** Local midnight of a stored calendar day. `new Date(day)` would read it as UTC. */
export function dayStart(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}
/** Exclusive end of a calendar day, safe across daylight saving changes. */
export function dayEnd(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d + 1).getTime()
}
export function toDay(time: number | string | Date) {
  const d = new Date(time)
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}
export const validDay = (day: string) => toDay(dayStart(day)) === day

/** Start of the local day, `months` calendar months ago, clamped to the month length. */
export function rangeStart(months: number, now: number) {
  const d = new Date(now)
  const last = new Date(d.getFullYear(), d.getMonth() - months + 1, 0)
  return new Date(
    last.getFullYear(),
    last.getMonth(),
    Math.min(d.getDate(), last.getDate()),
  ).getTime()
}
export function monthTicks(from: number, to: number, maximum = 6) {
  const first = new Date(from)
  const ticks: number[] = []
  for (let i = 0; ; i++) {
    const t = new Date(first.getFullYear(), first.getMonth() + i, 1).getTime()
    if (t > to) break
    if (t >= from) ticks.push(t)
  }
  const every = Math.max(1, Math.ceil(ticks.length / Math.max(1, maximum)))
  return ticks.filter((_, i) => i % every === 0)
}
export function monthLabel(time: number, lang: Lang) {
  const d = new Date(time)
  return d.toLocaleDateString(lang, { month: 'short' }) + ' ' + pad(d.getFullYear() % 100)
}
export const showDay = (day: string, lang: Lang) => new Date(dayStart(day)).toLocaleDateString(lang)

export function signed(n: number, lang: Lang) {
  const r = Math.round(n * 10) / 10
  return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toLocaleString(lang)
}
export const hours = (n: number, lang: Lang) =>
  n.toLocaleString(lang, { maximumFractionDigits: 1 }) + ' h'
export const band = (polarity: number) => (polarity < -1 ? 'low' : polarity > 1 ? 'high' : 'even')

export function episodeName(kind: EpisodeKind, lang: Lang) {
  const names = {
    depressive: ['Depressivo', 'Depressive'],
    hypomanic: ['Hipomaníaco', 'Hypomanic'],
    manic: ['Maníaco', 'Manic'],
    mixed: ['Misto', 'Mixed'],
  }
  return names[kind][lang === 'en-US' ? 1 : 0]
}

export type CoursePoint = { id: string; time: number; polarity?: number; sleepHours?: number }
export function moodPoints(entries: Entry[], from: number, to: number): CoursePoint[] {
  return entries
    .map((e) => ({
      id: e.id,
      kind: e.kind,
      time: Date.parse(e.timestamp),
      polarity: e.polarity,
      sleepHours: e.sleepHours,
    }))
    .filter(
      (e) =>
        e.kind === 'mood' &&
        e.time >= from &&
        e.time <= to &&
        (e.polarity !== undefined || e.sleepHours !== undefined),
    )
    .sort((a, b) => a.time - b.time)
}
/** One bar per local day. When a day has several records the latest one counts. */
export function sleepDays(points: CoursePoint[]) {
  const days = new Map<string, { time: number; sleepHours: number }>()
  for (const p of points)
    if (p.sleepHours !== undefined)
      days.set(toDay(p.time), {
        time: dayStart(toDay(p.time)) + DAY / 2,
        sleepHours: p.sleepHours,
      })
  return [...days.values()]
}
/** Clip a span to the window. An open span runs to the end of the window. */
export function clip(span: { start: string; end?: string }, from: number, to: number) {
  const a = Math.max(from, dayStart(span.start))
  const b = Math.min(to, span.end ? dayEnd(span.end) : to)
  return b > a ? { from: a, to: b } : undefined
}
export const active = (span: { start: string; end?: string }, today: string) =>
  span.start <= today && (!span.end || span.end >= today)

/** Vertical lane for each label so that neighbours do not overlap. Input sorted by x. */
export function labelLanes(labels: { x: number; width: number }[]) {
  const ends: number[] = []
  return labels.map(({ x, width }) => {
    let lane = ends.findIndex((end) => end <= x)
    if (lane < 0) lane = ends.length
    ends[lane] = x + width + 8
    return lane
  })
}

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length

export type BriefScore = { name: string; time: number; total: number; severity: string }
/**
 * Text for the user to paste into an assistant of their choice. Nothing is sent
 * from here. Calendar dates become day offsets, and names, notes, diary text and
 * answers are left out. Formulation is free text and is included only on request.
 */
export function buildBrief(
  input: {
    points: CoursePoint[]
    episodes: Episode[]
    medications: Medication[]
    scores: BriefScore[]
    formulation?: Formulation
    question: string
  },
  from: number,
  now: number,
  lang: Lang,
) {
  const t = (pt: string, en: string) => (lang === 'en-US' ? en : pt)
  const today = dayStart(toDay(now))
  const offset = (time: number) => {
    const n = Math.round((dayStart(toDay(time)) - today) / DAY)
    return t('dia ', 'day ') + (n > 0 ? '+' : '') + n
  }
  const span = (s: { start: string; end?: string }) =>
    offset(dayStart(s.start)) +
    t(' até ', ' to ') +
    (s.end ? offset(dayStart(s.end)) : t('o momento', 'present'))
  const out = [
    t(
      'Você apoia um profissional de saúde mental na organização de dados. Não faça diagnóstico nem prescreva. Separe observação de hipótese, aponte dados ausentes, vieses e explicações alternativas, e cite fontes verificáveis para qualquer afirmação clínica. Diga quando não souber.',
      'You help a mental health professional organize data. Do not diagnose or prescribe. Separate observation from hypothesis, point out missing data, biases and alternative explanations, and cite verifiable sources for any clinical claim. Say so when you do not know.',
    ),
    '',
    t(
      'Datas relativas: dia 0 é hoje. Humor de −5 (depressão) a +5 (elevação); eutimia de −1 a +1. Registros são autorrelato ou impressão do profissional, sem validação psicométrica.',
      'Relative dates: day 0 is today. Mood runs from −5 (depression) to +5 (elation); euthymia from −1 to +1. Records are self-report or clinician impression, without psychometric validation.',
    ),
  ]
  const section = (title: string, rows: string[]) =>
    out.push('', '## ' + title, ...(rows.length ? rows : [t('Sem registros.', 'No records.')]))
  const blocks: string[] = []
  // Blocks hold whole local days, so a day's records are never split between two.
  const d = new Date(now)
  const daysAgo = (n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n).getTime()
  for (let n = 0; daysAgo(n) >= from; n += 30) {
    const start = Math.max(from, daysAgo(n + 29)),
      end = daysAgo(n)
    const next = daysAgo(n - 1)
    const rows = input.points.filter((p) => p.time >= start && p.time < next)
    const moods = rows.flatMap((p) => (p.polarity === undefined ? [] : [p.polarity]))
    const nights = sleepDays(rows).map((p) => p.sleepHours)
    if (!moods.length && !nights.length) continue
    blocks.push(
      '- ' +
        offset(start) +
        t(' a ', ' to ') +
        offset(end) +
        ': ' +
        [
          moods.length &&
            t('humor', 'mood') +
              ' n=' +
              moods.length +
              ', ' +
              t('média ', 'mean ') +
              signed(mean(moods), lang) +
              ', ' +
              t('mín. ', 'min ') +
              signed(Math.min(...moods), lang) +
              ', ' +
              t('máx. ', 'max ') +
              signed(Math.max(...moods), lang),
          nights.length &&
            t('sono', 'sleep') +
              ' n=' +
              nights.length +
              ', ' +
              t('média ', 'mean ') +
              hours(mean(nights), lang) +
              ', ' +
              t('registros abaixo de ', 'records under ') +
              SHORT_SLEEP +
              ' h: ' +
              nights.filter((n) => n < SHORT_SLEEP).length,
        ]
          .filter(Boolean)
          .join('; '),
    )
  }
  section(t('Humor e sono, blocos de 30 dias', 'Mood and sleep, 30-day blocks'), blocks.reverse())
  section(
    t('Episódios', 'Episodes'),
    input.episodes
      .filter((e) => clip(e, from, now))
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((e) => '- ' + episodeName(e.kind, lang) + ': ' + span(e)),
  )
  section(
    t('Medicamentos', 'Medications'),
    input.medications
      .filter((m) => clip(m, from, now))
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((m) => '- ' + [m.name, m.dose].filter(Boolean).join(' ') + ': ' + span(m)),
  )
  section(
    t('Escalas', 'Scales'),
    input.scores
      .filter((s) => s.time >= from && s.time <= now)
      .map((s) => '- ' + offset(s.time) + ': ' + s.name + ' ' + s.total + ' (' + s.severity + ')'),
  )
  if (input.formulation) {
    const f = input.formulation
    section(
      t('Formulação', 'Formulation'),
      formulationFields(lang)
        .filter(([k]) => f[k].trim())
        .map(([k, label]) => '- ' + label + ': ' + f[k].trim()),
    )
  }
  section(t('Pergunta', 'Question'), [
    input.question.trim() ||
      t(
        'Resuma o curso no período e liste o que falta verificar.',
        'Summarize the course over this period and list what still needs checking.',
      ),
  ])
  return out.join('\n')
}

export type FormulationField = keyof Omit<Formulation, 'id' | 'patientId' | 'updatedAt'>
export function formulationFields(lang: Lang): [FormulationField, string, string][] {
  const t = (pt: string, en: string) => (lang === 'en-US' ? en : pt)
  return [
    [
      'presenting',
      t('Problemas atuais', 'Presenting problems'),
      t(
        'O que trouxe a pessoa e como afeta a vida dela.',
        'What brought the person and its impact.',
      ),
    ],
    [
      'predisposing',
      t('Fatores predisponentes', 'Predisposing factors'),
      t('História e vulnerabilidades anteriores.', 'History and earlier vulnerabilities.'),
    ],
    [
      'precipitating',
      t('Fatores precipitantes', 'Precipitating factors'),
      t('Eventos próximos ao início.', 'Events close to onset.'),
    ],
    [
      'perpetuating',
      t('Fatores perpetuantes', 'Perpetuating factors'),
      t('O que mantém o problema.', 'What keeps the problem going.'),
    ],
    [
      'protective',
      t('Fatores protetores', 'Protective factors'),
      t('Recursos, vínculos e pontos fortes.', 'Resources, relationships and strengths.'),
    ],
    [
      'plan',
      t('Hipóteses e plano', 'Hypotheses and plan'),
      t('Hipóteses a testar e próximos passos.', 'Hypotheses to test and next steps.'),
    ],
  ]
}
