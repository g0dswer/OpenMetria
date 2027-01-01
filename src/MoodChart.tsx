import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Episode, EpisodeKind, Medication, Props } from './types'
import {
  band,
  clip,
  DAY,
  dayStart,
  episodeName,
  hours,
  labelLanes,
  monthLabel,
  monthTicks,
  SHORT_SLEEP,
  signed,
  sleepDays,
  type CoursePoint,
} from './course'
import './course.css'

const LOW = '#1f5fbf',
  EVEN = '#33706b',
  HIGH = '#b3261e',
  GRID = '#dbe5df',
  INK = '#3d5552'
const dotColor = { low: LOW, even: EVEN, high: HIGH }
const areaColor: Record<EpisodeKind, [string, number]> = {
  depressive: [LOW, 0.16],
  hypomanic: [HIGH, 0.13],
  manic: [HIGH, 0.28],
  mixed: ['#8a5a00', 0.18],
}
const AXIS = 34,
  RIGHT = 24

export function RangePicker({
  value,
  onChange,
  lang,
}: {
  value: number
  onChange: (months: number) => void
  lang: Props['lang']
}) {
  return (
    <div className="course-range" role="group" aria-label={lang === 'en-US' ? 'Period' : 'Período'}>
      {[3, 6, 12].map((n) => (
        <button type="button" key={n} aria-pressed={value === n} onClick={() => onChange(n)}>
          {n} {lang === 'en-US' ? 'months' : 'meses'}
        </button>
      ))}
    </div>
  )
}

export function PolaritySelect({
  value,
  onChange,
  lang,
}: {
  value: string
  onChange: (v: string) => void
  lang: Props['lang']
}) {
  const t = (pt: string, en: string) => (lang === 'en-US' ? en : pt)
  const hint: Record<string, string> = {
    '5': t('elevação máxima', 'highest elation'),
    '1': t('limite superior da eutimia', 'upper limit of euthymia'),
    '0': t('humor habitual', 'usual mood'),
    '-1': t('limite inferior da eutimia', 'lower limit of euthymia'),
    '-5': t('depressão máxima', 'deepest depression'),
  }
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t('Não informar', 'Not recorded')}</option>
      {Array.from({ length: 21 }, (_, i) => 5 - i / 2).map((n) => (
        <option key={n} value={n}>
          {signed(n, lang)}
          {hint[n] ? ' · ' + hint[n] : ''}
        </option>
      ))}
    </select>
  )
}

export function MoodChart({
  points,
  episodes = [],
  medications = [],
  from,
  to,
  lang,
}: {
  points: CoursePoint[]
  episodes?: Episode[]
  medications?: Medication[]
  from: number
  to: number
  lang: Props['lang']
}) {
  const t = (pt: string, en: string) => (lang === 'en-US' ? en : pt)
  const [width, setWidth] = useState(700)
  const plot = Math.max(120, width - AXIS - RIGHT)
  // Room for half a dot or bar at both ends, so the first and last are not cut.
  const pad = (8 / plot) * (to - from)
  const x = (time: number) => ((time - from + pad) / (to - from + 2 * pad)) * plot
  const moods = points.filter((p) => p.polarity !== undefined)
  const nights = sleepDays(points)
  const spans = episodes.flatMap((e) => {
    const c = clip(e, from, to)
    return c ? [{ ...e, ...c }] : []
  })
  const starts = medications
    .map((m) => ({ ...m, time: dayStart(m.start) }))
    .filter((m) => m.time >= from && m.time <= to)
    .sort((a, b) => a.time - b.time)
  const placed = starts.map((m) => {
    const name = m.name.length > 22 ? m.name.slice(0, 21) + '…' : m.name
    const size = name.length * 6.6 + 4
    const flip = x(m.time) + size + 6 > plot
    return { ...m, name, flip, x: flip ? x(m.time) - size : x(m.time), width: size }
  })
  // Lanes need labels ordered by their left edge, which flipping can change.
  const order = placed.map((_, i) => i).sort((a, b) => placed[a].x - placed[b].x)
  const lanes = labelLanes(order.map((i) => placed[i]))
  const laneOf = placed.map((_, i) => lanes[order.indexOf(i)])
  // On narrow screens the curve fills the plot, so medication names go above it.
  const above = plot < 500 && starts.length > 0
  const head = above ? (Math.max(...lanes) + 1) * 15 : 0
  // Low episodes are named above the curve and high ones below, away from the line.
  const isTop = (k: EpisodeKind) => k === 'depressive' || k === 'mixed'
  const spanLanes = (top: boolean) => {
    const list = spans.filter((s) => isTop(s.kind) === top).sort((a, b) => a.from - b.from)
    const l = labelLanes(
      list.map((s) => {
        const size = episodeName(s.kind, lang).length * 6.6 + 8
        return { x: Math.min(x(s.from), plot - size), width: size }
      }),
    )
    return new Map(list.map((s, i) => [s.id, l[i]]))
  }
  const top = spanLanes(true),
    bottom = spanLanes(false)
  const topRows = top.size ? Math.max(...top.values()) + 1 : 0
  const ticks = monthTicks(from, to, Math.floor(plot / 72))
  const shared = {
    type: 'number' as const,
    scale: 'time' as const,
    domain: [from - pad, to + pad],
    allowDataOverflow: true,
    ticks,
    interval: 0 as const,
    tickFormatter: (v: number) => monthLabel(v, lang),
    tick: { fontSize: 12, fill: INK },
    tickLine: false,
    axisLine: { stroke: GRID },
  }
  const gap = nights.reduce(
    (m, n, i) => (i ? Math.min(m, n.time - nights[i - 1].time) : m),
    30 * DAY,
  )
  const bar = Math.max(1, Math.min(14, (gap / (to - from)) * plot * 0.7))
  const day = (v: number) => new Date(v).toLocaleDateString(lang)
  return (
    <div className="course-charts">
      <h3>{t('Oscilação do humor', 'Mood oscillation')}</h3>
      {moods.length || spans.length || starts.length ? (
        <figure
          role="group"
          aria-label={t(
            'Gráfico de oscilação do humor. Os valores estão na tabela de registros.',
            'Mood oscillation chart. Values are listed in the records table.',
          )}
        >
          <ResponsiveContainer
            width="100%"
            height={300 + head}
            onResize={(w) => w > 0 && setWidth(w)}
          >
            <ComposedChart
              data={moods}
              margin={{ top: 8 + head, right: RIGHT, bottom: 0, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke={GRID} />
              <ReferenceArea y1={-1} y2={1} fill={EVEN} fillOpacity={0.12} />
              {spans.map((s) => (
                <ReferenceArea
                  key={s.id}
                  x1={s.from}
                  x2={s.to}
                  fill={areaColor[s.kind][0]}
                  fillOpacity={areaColor[s.kind][1]}
                  label={({ viewBox }: any) => {
                    const name = episodeName(s.kind, lang)
                    const left = Math.min(viewBox.x + 4, AXIS + plot - name.length * 6.6)
                    return (
                      <text
                        x={left}
                        y={
                          isTop(s.kind)
                            ? viewBox.y + 14 + (top.get(s.id) ?? 0) * 15
                            : viewBox.y + viewBox.height - 6 - (bottom.get(s.id) ?? 0) * 15
                        }
                        className="course-label"
                      >
                        {name}
                      </text>
                    )
                  }}
                />
              ))}
              <XAxis dataKey="time" {...shared} />
              <YAxis
                width={AXIS}
                domain={[-5, 5]}
                ticks={[-5, 0, 5]}
                tickFormatter={(v: number) => signed(v, lang)}
                tick={{ fontSize: 12, fill: INK }}
                tickLine={false}
                axisLine={false}
              />
              {placed.map((m, i) => (
                <ReferenceLine
                  key={m.id}
                  x={m.time}
                  stroke={INK}
                  strokeWidth={1.5}
                  strokeDasharray="2 4"
                  label={({ viewBox }: any) => (
                    <text
                      x={viewBox.x + (m.flip ? -5 : 5)}
                      y={
                        above
                          ? viewBox.y - 5 - laneOf[i] * 15
                          : viewBox.y + 14 + (topRows + laneOf[i]) * 15
                      }
                      textAnchor={m.flip ? 'end' : 'start'}
                      className="course-label"
                    >
                      {m.name}
                    </text>
                  )}
                />
              ))}
              <Tooltip
                isAnimationActive={false}
                content={({ active, payload }: any) => {
                  const p = active && (payload?.[0]?.payload as CoursePoint | undefined)
                  if (!p || p.polarity === undefined) return null
                  return (
                    <div className="course-tip">
                      <strong>{signed(p.polarity, lang)}</strong> {day(p.time)}
                      {p.sleepHours !== undefined && (
                        <div>
                          {t('Sono', 'Sleep')} {hours(p.sleepHours, lang)}
                        </div>
                      )}
                      {spans
                        .filter((s) => p.time >= s.from && p.time <= s.to)
                        .map((s) => (
                          <div key={s.id}>{episodeName(s.kind, lang)}</div>
                        ))}
                    </div>
                  )
                }}
              />
              <Line
                dataKey="polarity"
                stroke="#26413e"
                strokeWidth={2}
                isAnimationActive={false}
                dot={({ cx, cy, payload }: any) => (
                  <circle
                    key={payload.id}
                    data-band={band(payload.polarity)}
                    cx={cx}
                    cy={cy}
                    r={moods.length > 120 ? 2.5 : 4}
                    fill={dotColor[band(payload.polarity)]}
                  />
                )}
                activeDot={{ r: 6 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
          <figcaption>
            {t(
              'Faixa central: eutimia, de −1 a +1. Pontos: azul abaixo da faixa, vermelho acima. Áreas coloridas: episódios. Linhas tracejadas: início de medicamento.',
              'Central band: euthymia, −1 to +1. Dots: blue below the band, red above. Shaded areas: episodes. Dashed lines: medication start.',
            )}
          </figcaption>
        </figure>
      ) : (
        <p>
          {t('Sem registros de oscilação neste período.', 'No oscillation records in this period.')}
        </p>
      )}
      <h3>{t('Horas de sono', 'Hours of sleep')}</h3>
      {nights.length ? (
        <figure
          role="group"
          aria-label={t(
            'Gráfico de horas de sono. Os valores estão na tabela de registros.',
            'Hours of sleep chart. Values are listed in the records table.',
          )}
        >
          <ResponsiveContainer width="100%" height={170}>
            <BarChart data={nights} margin={{ top: 8, right: RIGHT, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="time" {...shared} />
              <YAxis
                width={AXIS}
                domain={[0, nights.some((n) => n.sleepHours > 12) ? 24 : 12]}
                ticks={nights.some((n) => n.sleepHours > 12) ? [0, 6, 12, 18, 24] : [0, 6, 12]}
                tick={{ fontSize: 12, fill: INK }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                isAnimationActive={false}
                cursor={false}
                content={({ active, payload }: any) => {
                  const p = active && payload?.[0]?.payload
                  return p ? (
                    <div className="course-tip">
                      <strong>{hours(p.sleepHours, lang)}</strong> {day(p.time)}
                    </div>
                  ) : null
                }}
              />
              <Bar
                dataKey="sleepHours"
                barSize={bar}
                radius={bar > 6 ? [3, 3, 0, 0] : 0}
                isAnimationActive={false}
              >
                {nights.map((n) => (
                  <Cell key={n.time} fill={n.sleepHours < SHORT_SLEEP ? HIGH : LOW} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <figcaption>
            {t(
              'Vermelho: menos de 5 h. É um destaque visual, não um limite diagnóstico.',
              'Red: under 5 h. This is a visual cue, not a diagnostic threshold.',
            )}
          </figcaption>
        </figure>
      ) : (
        <p>{t('Sem registros de sono neste período.', 'No sleep records in this period.')}</p>
      )}
    </div>
  )
}
