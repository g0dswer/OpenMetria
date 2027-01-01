import { EvolutionExport } from './EvolutionExport'
import { useState } from 'react'
import {
  Activity,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Heart,
  Target,
  UserRound,
  Pencil,
  Trash2,
  Share2,
  ChevronRight,
} from 'lucide-react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts'
import { jsPDF } from 'jspdf'
import { savePDF } from './files'
import { catalog, score } from './engine'
import { gasTScore } from './gas'
import type { Props, Entry, Answer } from './types'
import './patient.css'
import { VirtualHistory } from './VirtualHistory'
import { MoodChart, PolaritySelect, RangePicker } from './MoodChart'
import { moodPoints, rangeStart } from './course'
import { moodText } from './CarePanels'

const emotions = [
  'Alegria',
  'Tristeza',
  'Raiva',
  'Medo',
  'Desgosto',
  'Surpresa',
  'Ansiedade',
  'Vergonha',
  'Culpa',
  'Alívio',
  'Calma',
  'Esperança',
  'Frustração',
  'Solidão',
  'Gratidão',
  'Inveja',
  'Orgulho',
  'Preocupação',
]
const emotionsEn = [
  'Joy',
  'Sadness',
  'Anger',
  'Fear',
  'Disgust',
  'Surprise',
  'Anxiety',
  'Shame',
  'Guilt',
  'Relief',
  'Calm',
  'Hope',
  'Frustration',
  'Loneliness',
  'Gratitude',
  'Envy',
  'Pride',
  'Worry',
]
const distortions = [
  'Catastrofização',
  'Leitura mental',
  'Tudo ou nada',
  'Generalização',
  'Filtragem mental',
]
const skills = [
  'Tolerância ao mal-estar',
  'Regulação emocional',
  'Atenção plena',
  'Efetividade interpessoal',
]
const faces = ['😣', '🙁', '😐', '🙂', '😊']
const id = () => crypto.randomUUID()
const localTime = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

export default function Patient({ data, update, share, profile, receive, lang }: Props) {
  const en = lang === 'en-US',
    t = (pt: string, eng: string) => (en ? eng : pt)
  const [tab, setTab] = useState(0)
  const [chartDays, setChartDays] = useState(0)
  const [kind, setKind] = useState<Entry['kind'] | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [mood, setMood] = useState(2)
  const [polarity, setPolarity] = useState('')
  const [sleep, setSleep] = useState('')
  const [months, setMonths] = useState(3)
  const [date, setDate] = useState(localTime(new Date()))
  const [selected, setSelected] = useState<Record<string, number>>({})
  const [fields, setFields] = useState<Record<string, string>>({})
  const [strong, setStrong] = useState(false)
  const [checks, setChecks] = useState<string[]>([])
  const [assignment, setAssignment] = useState<string | null>(null)
  const [answers, setAnswers] = useState<(number | string)[]>([])
  const [step, setStep] = useState(0)
  const [note, setNote] = useState('')
  const [period, setPeriod] = useState('all')
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [strongOnly, setStrongOnly] = useState(false)
  const [emotionFilter, setEmotionFilter] = useState('')
  const [intensityFilter, setIntensityFilter] = useState('0')
  const [participant, setParticipant] = useState('')
  const [level, setLevel] = useState(0)
  const [goalId, setGoalId] = useState<string | null>(null)
  const [lastReturn, setLastReturn] = useState<Answer | null>(null)
  const current = data.assignments.find((a) => a.id === assignment)
  const field = (name: string, value: string) => setFields((v) => ({ ...v, [name]: value }))
  const start = (k: Entry['kind'], e?: Entry) => {
    setKind(k)
    setEditing(e?.id ?? null)
    setMood(e?.moodScore ?? 2)
    setPolarity(e?.polarity === undefined ? '' : String(e.polarity))
    setSleep(e?.sleepHours === undefined ? '' : String(e.sleepHours))
    setDate(localTime(e ? new Date(e.timestamp) : new Date()))
    setSelected(Object.fromEntries((e?.emotions ?? []).map((x) => [x.name, x.intensity])))
    setFields({
      note: e?.note ?? '',
      situation: e?.situation ?? '',
      automaticThoughts: e?.automaticThoughts ?? '',
      actions: e?.actions ?? '',
      alternativeThought: e?.alternativeThought ?? '',
      postIntensity: String(e?.postIntensity ?? 0),
      impulse: e?.impulse ?? '',
      trigger: e?.trigger ?? '',
      intensity: String(e?.intensity ?? 5),
      outcome: e?.outcome ?? '',
    })
    setStrong(e?.isStrongThought ?? false)
    setChecks((k === 'dbt' ? e?.skillsUsed : e?.cognitiveDistortions) ?? [])
  }
  const save = () => {
    const timestamp = new Date(date).toISOString()
    const entry: Entry = {
      id: editing ?? id(),
      patientId: 'self',
      timestamp,
      kind: kind!,
      emotions: Object.entries(selected).map(([name, intensity]) => ({ name, intensity })),
      updatedAt: new Date().toISOString(),
      isRetroactive: timestamp.slice(0, 10) !== new Date().toISOString().slice(0, 10),
      ...fields,
      moodScore: kind === 'mood' ? mood : undefined,
      polarity: kind === 'mood' && polarity ? Number(polarity) : undefined,
      sleepHours: kind === 'mood' && sleep ? Number(sleep) : undefined,
      isStrongThought: strong,
      cognitiveDistortions: kind === 'rpd' ? checks : [],
      skillsUsed: kind === 'dbt' ? checks : [],
      intensity: Number(fields.intensity),
      postIntensity: Number(fields.postIntensity),
    }
    update({ entries: [entry, ...data.entries.filter((e) => e.id !== entry.id)] })
    setKind(null)
  }
  const openForm = (a: (typeof data.assignments)[number]) => {
    const draft = data.responses.find((r) => r.assignmentId === a.id && r.isDraft)
    setAssignment(a.id)
    setAnswers(draft?.answers ?? [])
    setNote(draft?.patientNote ?? '')
    setParticipant(draft?.participant ?? '')
    setStep(
      draft
        ? Math.max(
            0,
            Array.from({ length: a.instrument.items.length }, (_, i) => draft.answers[i]).findIndex(
              (v) => v === undefined,
            ),
          )
        : 0,
    )
    if (
      draft &&
      draft.answers.length === a.instrument.items.length &&
      a.instrument.items.every((_, i) => draft.answers[i] !== undefined)
    )
      setStep(a.instrument.items.length)
  }
  const saveAnswer = (
    a: typeof current,
    ans: (number | string)[],
    n: string,
    draft: boolean,
    p = participant,
  ) => {
    if (!a) return
    const old = data.responses.find((r) => r.assignmentId === a.id && r.isDraft)
    const r: Answer = {
      id: old?.id ?? id(),
      assignmentId: a.id,
      patientId: 'self',
      submittedAt: new Date().toISOString(),
      answers: ans,
      patientNote: n,
      isDraft: draft,
      participant:
        (!a.anonymous && (a.respondentType === 'informant' || a.groupId) ? p : undefined) ||
        undefined,
    }
    update({ responses: [r, ...data.responses.filter((x) => x.id !== r.id)] })
    return r
  }
  const changeAnswer = (value: number | string) => {
    const next = [...answers]
    next[step] = value
    setAnswers(next)
    saveAnswer(current, next, note, true)
  }
  const toggle = (x: string) =>
    setChecks((v) => (v.includes(x) ? v.filter((z) => z !== x) : [...v, x]))
  const filtered = data.entries
    .filter((e) => {
      const days = period === 'all' ? Infinity : Number(period)
      return (
        Date.now() - Date.parse(e.timestamp) <= days * 86400000 &&
        (filter === 'all' || e.kind === filter) &&
        (!strongOnly || e.isStrongThought) &&
        (!emotionFilter || e.emotions.some((x) => x.name === emotionFilter)) &&
        (!Number(intensityFilter) ||
          e.emotions.some((x) => x.intensity >= Number(intensityFilter)) ||
          (e.kind === 'dbt' && (e.intensity ?? 0) * 10 >= Number(intensityFilter))) &&
        JSON.stringify(e).toLowerCase().includes(search.toLowerCase())
      )
    })
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
  const now = Date.now()
  const hasCourse = data.entries.some(
    (e) => e.kind === 'mood' && (e.polarity !== undefined || e.sleepHours !== undefined),
  )
  const chart = filtered
    .filter((e) => e.kind === 'mood')
    .slice()
    .reverse()
    .map((e) => ({ date: new Date(e.timestamp).toLocaleDateString(lang), score: e.moodScore ?? 0 }))
  const exportHistory = (format: 'pdf' | 'json' | 'csv') => {
    if (format === 'json') {
      share({ kind: 'return', entries: filtered })
      return
    }
    const lines = filtered.map((e) => [
      e.timestamp,
      e.kind,
      e.moodScore ?? '',
      e.emotions.map((x) => x.name + ': ' + x.intensity).join('; '),
      e.situation ?? '',
      e.automaticThoughts ?? '',
      e.actions ?? '',
      e.alternativeThought ?? '',
      e.impulse ?? '',
      e.trigger ?? '',
      e.intensity ?? '',
      e.skillsUsed?.join('; ') ?? '',
      e.outcome ?? '',
      e.note ?? '',
      e.polarity ?? '',
      e.sleepHours ?? '',
    ])
    let blob: Blob, filename: string
    if (format === 'pdf') {
      const doc = new jsPDF()
      doc.text(t('Histórico pessoal', 'Personal history'), 15, 18)
      let y = 28
      for (const line of lines) {
        const parts = doc.splitTextToSize(line.join(' | '), 175) as string[]
        for (const part of parts) {
          if (y > 275) {
            doc.addPage()
            y = 18
          }
          doc.text(part, 15, y)
          y += 6
        }
      }
      void savePDF(doc, 'historico.pdf')
      return
    }
    blob = new Blob(
      [
        lines
          .map((l) =>
            l
              .map(
                (v) =>
                  '"' +
                  (typeof v === 'number' ? String(v) : v.replace(/^([=+@-]|\s)/, "'$1")).replaceAll(
                    '"',
                    '""',
                  ) +
                  '"',
              )
              .join(','),
          )
          .join('\n'),
      ],
      { type: 'text/csv;charset=utf-8' },
    )
    filename = 'historico.csv'
    const url = URL.createObjectURL(blob),
      a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }
  const responsePDF = (a: (typeof data.assignments)[number], r: Answer) => {
    const doc = new jsPDF()
    const text = [
      a.instrument.name,
      new Date(r.submittedAt).toLocaleString(lang),
      ...a.instrument.items.map((item, i) => {
        const value = r.answers[i]
        return (
          item.text +
          ' — ' +
          (item.type === 'choice' && typeof value === 'number'
            ? (item.options?.[value] ?? '')
            : String(value ?? ''))
        )
      }),
      t('Recado', 'Note') + ': ' + r.patientNote,
    ]
    if (
      a.showChartToPatient &&
      a.instrument.items.some((it) => it.type === 'choice' || it.type === 'slider')
    ) {
      try {
        text.push(t('Escore', 'Score') + ': ' + score(a.instrument, r.answers).total)
      } catch {
        /* invalid response */
      }
    }
    let y = 18
    for (const line of text)
      for (const part of doc.splitTextToSize(line, 175) as string[]) {
        if (y > 275) {
          doc.addPage()
          y = 18
        }
        doc.text(part, 15, y)
        y += 6
      }
    void savePDF(doc, 'resposta.pdf')
  }
  const tabs = [
    t('Hoje', 'Today'),
    t('Histórico', 'History'),
    t('Instrumentos', 'Instruments'),
    t('Metas', 'Goals'),
    t('Perfil', 'Profile'),
  ]
  const icons = [CalendarDays, Activity, ClipboardList, Target, UserRound]
  const visibleSeries = data.assignments
    .filter(
      (a) =>
        a.showChartToPatient &&
        a.instrument.items.some((it) => it.type === 'choice' || it.type === 'slider'),
    )
    .map((a) => ({
      assignment: a,
      points: data.responses
        .filter(
          (r) =>
            r.assignmentId === a.id &&
            !r.isDraft &&
            (!chartDays || Date.parse(r.submittedAt) >= Date.now() - chartDays * 86400000),
        )
        .sort((x, y) => x.submittedAt.localeCompare(y.submittedAt))
        .flatMap((r) => {
          try {
            return [
              {
                date: new Date(r.submittedAt).toLocaleDateString(lang),
                score: score(a.instrument, r.answers).total,
              },
            ]
          } catch {
            return []
          }
        }),
    }))
  const gasDates = [
    ...new Set(data.goals.flatMap((g) => g.evaluations.map((e) => e.timestamp.slice(0, 10)))),
  ].sort()
  const gasPoints = gasDates.map((date) => {
    const observations = data.goals.flatMap((g) => {
      const e = g.evaluations.filter((v) => v.timestamp.slice(0, 10) <= date).at(-1)
      return e ? [{ level: e.level, weight: g.weight }] : []
    })
    return {
      date,
      score: observations.length
        ? gasTScore(observations as Parameters<typeof gasTScore>[0], data.rho)
        : 50,
    }
  })
  const pending = data.assignments.filter(
    (a) => !data.responses.some((r) => r.assignmentId === a.id && !r.isDraft),
  )
  const input = (key: string, label: string, multi = true) => (
    <label className="pt-field">
      {label}
      {multi ? (
        <textarea value={fields[key] ?? ''} onChange={(e) => field(key, e.target.value)} />
      ) : (
        <input value={fields[key] ?? ''} onChange={(e) => field(key, e.target.value)} />
      )}
    </label>
  )
  const titles = {
    mood: t('Registrar humor', 'Log mood'),
    rpd: t('Registro de pensamentos', 'Thought record'),
    dbt: t('Registrar impulso', 'Log urge'),
  }
  return (
    <section className="patient-ui">
      <nav className="pt-tabs">
        {tabs.map((label, i) => {
          const Icon = icons[i]
          return (
            <button
              key={label}
              className={tab === i ? 'active' : ''}
              onClick={() => {
                setTab(i)
                setKind(null)
                setAssignment(null)
                setGoalId(null)
                if (i === 4) {
                  setTab(0)
                  profile()
                }
              }}
            >
              <Icon size={17} />
              {label}
            </button>
          )
        })}
      </nav>
      {kind ? (
        <article className="pt-card">
          <div className="pt-heading">
            <h2>{titles[kind]}</h2>
            <button onClick={() => setKind(null)}>{t('Voltar', 'Back')}</button>
          </div>
          <label className="pt-field">
            {t('Data e hora', 'Date and time')}
            <input
              type="datetime-local"
              max={localTime(new Date())}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          {kind === 'mood' && (
            <>
              <h3>{t('Como você está?', 'How are you?')}</h3>
              <div className="pt-faces">
                {faces.map((f, i) => (
                  <button
                    aria-pressed={mood === i}
                    className={mood === i ? 'active' : ''}
                    key={f}
                    onClick={() => setMood(i)}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <input
                aria-label={t('Humor', 'Mood')}
                type="range"
                min="0"
                max="4"
                value={mood}
                onChange={(e) => setMood(+e.target.value)}
              />
              <label className="pt-field">
                {t(
                  'Oscilação do humor, de −5 a +5 (opcional)',
                  'Mood oscillation, −5 to +5 (optional)',
                )}
                <PolaritySelect value={polarity} onChange={setPolarity} lang={lang} />
              </label>
              <label className="pt-field">
                {t('Horas de sono (opcional)', 'Hours of sleep (optional)')}
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="24"
                  step="any"
                  value={sleep}
                  onChange={(e) => setSleep(e.target.value)}
                />
              </label>
            </>
          )}
          {kind === 'rpd' &&
            input('situation', t('1. Situação / gatilho', '1. Situation / trigger'))}
          {kind !== 'dbt' && (
            <>
              <h3>{t('Sentimentos', 'Emotions')}</h3>
              {[0, 1].map((group) => (
                <div key={group}>
                  <p className="pt-muted">
                    {group === 0
                      ? t('Emoções básicas', 'Basic emotions')
                      : t('Sentimentos associados', 'Related feelings')}
                  </p>
                  <div className="pt-chips">
                    {emotions.map(
                      (name, i) =>
                        (i < 6 ? 0 : 1) === group && (
                          <button
                            key={name}
                            className={name in selected ? 'active' : ''}
                            onClick={() =>
                              setSelected((s) => {
                                const n = { ...s }
                                if (name in n) delete n[name]
                                else n[name] = 50
                                return n
                              })
                            }
                          >
                            {en ? emotionsEn[i] : name}
                          </button>
                        ),
                    )}
                  </div>
                </div>
              ))}
              {Object.keys(selected).map((n) => (
                <label className="pt-field" key={n}>
                  {n} · {selected[n]}
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={selected[n]}
                    onChange={(e) => setSelected((s) => ({ ...s, [n]: +e.target.value }))}
                  />
                </label>
              ))}
            </>
          )}
          {kind === 'rpd' && (
            <>
              {input('automaticThoughts', t('3. Pensamentos automáticos', '3. Automatic thoughts'))}
              <label>
                <input
                  type="checkbox"
                  checked={strong}
                  onChange={(e) => setStrong(e.target.checked)}
                />{' '}
                {t('Pensamento forte', 'Strong thought')}
              </label>
              <h3>{t('4. Distorções opcionais', '4. Optional distortions')}</h3>
              <div className="pt-chips">
                {distortions.map((x) => (
                  <button
                    key={x}
                    className={checks.includes(x) ? 'active' : ''}
                    onClick={() => toggle(x)}
                  >
                    {en
                      ? [
                          'Catastrophizing',
                          'Mind reading',
                          'All or nothing',
                          'Overgeneralization',
                          'Mental filtering',
                        ][distortions.indexOf(x)]
                      : x}
                  </button>
                ))}
              </div>
              {input('actions', t('5. Ações / comportamentos', '5. Actions / behaviors'))}
              {input(
                'alternativeThought',
                t('6. Pensamento alternativo', '6. Alternative thought'),
              )}
              <label className="pt-field">
                {t('Intensidade após reavaliação', 'Intensity after reassessment')} ·{' '}
                {fields.postIntensity}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={fields.postIntensity}
                  onChange={(e) => field('postIntensity', e.target.value)}
                />
              </label>
            </>
          )}
          {kind === 'dbt' && (
            <>
              {input('impulse', t('Impulso', 'Urge'))}
              {input('trigger', t('Gatilho', 'Trigger'))}
              <label className="pt-field">
                {t('Intensidade', 'Intensity')} · {fields.intensity}
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={fields.intensity}
                  onChange={(e) => field('intensity', e.target.value)}
                />
              </label>
              <h3>{t('Habilidades DBT', 'DBT skills')}</h3>
              <div className="pt-chips">
                {skills.map((x) => (
                  <button
                    key={x}
                    className={checks.includes(x) ? 'active' : ''}
                    onClick={() => toggle(x)}
                  >
                    {en
                      ? [
                          'Distress tolerance',
                          'Emotion regulation',
                          'Mindfulness',
                          'Interpersonal effectiveness',
                        ][skills.indexOf(x)]
                      : x}
                  </button>
                ))}
              </div>
              {input('outcome', t('Desfecho', 'Outcome'))}
            </>
          )}
          {input('note', t('Nota opcional', 'Optional note'))}
          <button
            className="pt-primary"
            disabled={
              !date ||
              (kind === 'mood' && !!sleep && !(Number(sleep) >= 0 && Number(sleep) <= 24)) ||
              new Date(date) > new Date() ||
              (kind === 'rpd' && !fields.situation?.trim()) ||
              (kind === 'dbt' && !fields.impulse?.trim())
            }
            onClick={save}
          >
            {t('Salvar registro', 'Save entry')}
          </button>
        </article>
      ) : current ? (
        <article className="pt-card">
          <div className="pt-heading">
            <h2>{current.instrument.name}</h2>
            <button onClick={() => setAssignment(null)}>{t('Voltar', 'Back')}</button>
          </div>
          {current.instrument.instructions && (
            <p className="pt-muted">{current.instrument.instructions}</p>
          )}
          {!current.anonymous && (current.respondentType === 'informant' || !!current.groupId) && (
            <label className="pt-field">
              {current.respondentType === 'informant'
                ? t('Identificação do informante', 'Informant identifier')
                : t('Identificação do participante', 'Participant identifier')}
              <input value={participant} onChange={(e) => setParticipant(e.target.value)} />
            </label>
          )}
          {step < current.instrument.items.length ? (
            <>
              <p>
                {step + 1} / {current.instrument.items.length}
              </p>
              <h3>{current.instrument.items[step].text}</h3>
              {current.instrument.items[step].type === 'multi' ? (
                <div className="pt-options">
                  {current.instrument.items[step].options?.map((o) => {
                    const selected = String(answers[step] ?? '')
                      .split(' | ')
                      .filter(Boolean)
                    const active = selected.includes(o)
                    return (
                      <button
                        key={o}
                        aria-pressed={active}
                        className={active ? 'active' : ''}
                        onClick={() =>
                          changeAnswer(
                            (active ? selected.filter((x) => x !== o) : [...selected, o]).join(
                              ' | ',
                            ),
                          )
                        }
                      >
                        {o}
                      </button>
                    )
                  })}
                </div>
              ) : current.instrument.items[step].type === 'choice' ? (
                <div className="pt-options">
                  {current.instrument.items[step].options?.map((o, i) => (
                    <button
                      key={i}
                      className={answers[step] === i ? 'active' : ''}
                      onClick={() => changeAnswer(i)}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              ) : current.instrument.items[step].type === 'slider' ? (
                <label className="pt-field">
                  {answers[step] ?? '—'}
                  <input
                    type="range"
                    min="0"
                    max={current.instrument.items[step].max ?? 100}
                    value={answers[step] ?? 0}
                    onChange={(e) => changeAnswer(+e.target.value)}
                  />
                  <button onClick={() => changeAnswer(Number(answers[step] ?? 0))}>
                    {t('Confirmar valor', 'Confirm value')}
                  </button>
                </label>
              ) : (
                <textarea
                  value={answers[step] ?? ''}
                  onChange={(e) => changeAnswer(e.target.value)}
                />
              )}
            </>
          ) : (
            <label className="pt-field">
              {t('Recado opcional ao profissional', 'Optional note to clinician')}
              <textarea
                value={note}
                onChange={(e) => {
                  setNote(e.target.value)
                  saveAnswer(current, answers, e.target.value, true)
                }}
              />
            </label>
          )}
          <p className="pt-muted">
            {t('Progresso salvo neste aparelho', 'Progress saved on this device')}
          </p>
          <div className="pt-actions">
            <button disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
              {t('Anterior', 'Previous')}
            </button>
            {step < current.instrument.items.length ? (
              <button
                className="pt-primary"
                disabled={
                  answers[step] === undefined ||
                  (current.instrument.items[step].type === 'multi' && !answers[step])
                }
                onClick={() => setStep((s) => s + 1)}
              >
                {t('Próximo', 'Next')}
              </button>
            ) : (
              <button
                className="pt-primary"
                disabled={
                  !!(current.groupId || current.respondentType === 'informant') &&
                  !current.anonymous &&
                  !participant.trim()
                }
                onClick={() => {
                  try {
                    score(current.instrument, answers)
                    const r = saveAnswer(current, answers, note, false)
                    if (r) setLastReturn(r)
                    setAssignment(null)
                    setTab(2)
                  } catch {
                    alert(t('Confira as respostas.', 'Check your answers.'))
                  }
                }}
              >
                {t('Finalizar', 'Finish')}
              </button>
            )}
          </div>
        </article>
      ) : goalId ? (
        <article className="pt-card">
          <h2>{data.goals.find((g) => g.id === goalId)?.title}</h2>
          {[-2, -1, 0, 1, 2].map((l, i) => (
            <button className={level === l ? 'active' : ''} key={l} onClick={() => setLevel(l)}>
              {l} · {data.goals.find((g) => g.id === goalId)?.levels[i]}
            </button>
          ))}
          <div className="pt-actions">
            <button onClick={() => setGoalId(null)}>{t('Voltar', 'Back')}</button>
            <button
              className="pt-primary"
              onClick={() => {
                update({
                  goals: data.goals.map((g) =>
                    g.id === goalId
                      ? {
                          ...g,
                          evaluations: [
                            ...g.evaluations,
                            { timestamp: new Date().toISOString(), level },
                          ],
                        }
                      : g,
                  ),
                })
                setGoalId(null)
              }}
            >
              {t('Salvar avaliação', 'Save evaluation')}
            </button>
          </div>
        </article>
      ) : tab === 0 ? (
        <>
          <div className="pt-hero">
            <span className="pt-eyebrow">{t('SEU ESPAÇO', 'YOUR SPACE')}</span>
            <h1>{t('Como você está hoje?', 'How are you today?')}</h1>
            <p>
              {t('Acompanhe suas emoções no seu ritmo.', 'Track your emotions at your own pace.')}
            </p>
            <div className="pt-faces">
              {faces.map((f, i) => (
                <button
                  key={f}
                  onClick={() => {
                    start('mood')
                    setMood(i)
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div className="pt-grid">
            {(['mood', 'rpd', 'dbt'] as const).map((k) => (
              <button className="pt-tile" key={k} onClick={() => start(k)}>
                {k === 'mood' ? (
                  <Heart size={20} />
                ) : k === 'rpd' ? (
                  <BookOpen size={20} />
                ) : (
                  <Activity size={20} />
                )}
                <strong>{titles[k]}</strong>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
          <article className="pt-card">
            <div className="pt-heading">
              <h2>{t('Para responder agora', 'Ready to answer')}</h2>
              <button onClick={receive}>{t('Receber link', 'Receive link')}</button>
            </div>
            {pending.filter((a) => !a.dueDate || Date.parse(a.dueDate) >= Date.now()).length ? (
              pending
                .filter((a) => !a.dueDate || Date.parse(a.dueDate) >= Date.now())
                .map((a) => (
                  <button className="pt-row" key={a.id} onClick={() => openForm(a)}>
                    {a.instrument.name}
                    <ChevronRight size={16} />
                  </button>
                ))
            ) : (
              <p className="pt-muted">
                {t('Nenhum instrumento pendente.', 'No pending instruments.')}
              </p>
            )}
            <h3>{t('Atrasados', 'Overdue')}</h3>
            {pending
              .filter((a) => a.dueDate && Date.parse(a.dueDate) < Date.now())
              .map((a) => (
                <button className="pt-row" key={a.id} onClick={() => openForm(a)}>
                  {a.instrument.name}
                  <ChevronRight size={16} />
                </button>
              ))}
            <h3>{t('Recorrentes', 'Recurring')}</h3>
            {data.assignments
              .filter((a) => a.recurring)
              .map((a) => (
                <button className="pt-row" key={a.id} onClick={() => openForm(a)}>
                  {a.instrument.name}
                  <ChevronRight size={16} />
                </button>
              ))}
          </article>
        </>
      ) : tab === 1 ? (
        <article className="pt-card">
          <h2>{t('Histórico emocional', 'Emotional history')}</h2>
          <div className="pt-actions">
            <select
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value)
              }}
            >
              {['7', '30', '90', 'all'].map((x) => (
                <option key={x} value={x}>
                  {x === 'all' ? t('Tudo', 'All') : x + 'd'}
                </option>
              ))}
            </select>
            <select
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value)
              }}
            >
              {['all', 'mood', 'rpd', 'dbt'].map((x) => (
                <option key={x} value={x}>
                  {
                    (
                      {
                        all: t('Todos', 'All'),
                        mood: t('Humor', 'Mood'),
                        rpd: 'RPD',
                        dbt: 'DBT',
                      } as Record<string, string>
                    )[x]
                  }
                </option>
              ))}
            </select>
            <input
              placeholder={t('Buscar', 'Search')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
              }}
            />
            <select
              value={emotionFilter}
              onChange={(e) => {
                setEmotionFilter(e.target.value)
              }}
            >
              <option value="">{t('Todas emoções', 'All emotions')}</option>
              {emotions.map((x, i) => (
                <option key={x} value={x}>
                  {en ? emotionsEn[i] : x}
                </option>
              ))}
            </select>
            <select
              aria-label={t('Intensidade mínima', 'Minimum intensity')}
              value={intensityFilter}
              onChange={(e) => {
                setIntensityFilter(e.target.value)
              }}
            >
              {[0, 25, 50, 75, 100].map((n) => (
                <option key={n} value={n}>
                  {t('Intensidade mínima', 'Minimum intensity')} {n}
                </option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={strongOnly}
                onChange={(e) => {
                  setStrongOnly(e.target.checked)
                }}
              />{' '}
              {t('Pensamentos fortes', 'Strong thoughts')}
            </label>
          </div>
          {hasCourse && (
            <>
              <RangePicker value={months} onChange={setMonths} lang={lang} />
              <MoodChart
                points={moodPoints(data.entries, rangeStart(months, now), now)}
                from={rangeStart(months, now)}
                to={now}
                lang={lang}
              />
            </>
          )}
          {chart.length > 0 && (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis domain={[0, 4]} />
                <Tooltip />
                <Line type="monotone" dataKey="score" stroke="#147d73" />
              </LineChart>
            </ResponsiveContainer>
          )}
          <p>
            {Object.entries(
              filtered
                .flatMap((e) => e.emotions)
                .reduce<Record<string, number>>(
                  (a, e) => ({ ...a, [e.name]: (a[e.name] ?? 0) + 1 }),
                  {},
                ),
            ).map(([n, c]) => (
              <span className="pt-badge" key={n}>
                {en ? (emotionsEn[emotions.indexOf(n)] ?? n) : n} {c}
              </span>
            ))}
          </p>
          <VirtualHistory
            items={filtered}
            label={t('Histórico de registros', 'Entry history')}
            resetKey={JSON.stringify([
              period,
              filter,
              search,
              emotionFilter,
              intensityFilter,
              strongOnly,
            ])}
            render={(e) => (
              <div className="pt-row">
                <span>
                  {new Date(e.timestamp).toLocaleString(lang)} ·{' '}
                  {
                    {
                      mood: t('Humor', 'Mood'),
                      rpd: 'RPD',
                      dbt: 'DBT',
                    }[e.kind]
                  }{' '}
                  {e.isStrongThought ? '⚑' : ''}
                  <small>
                    {[
                      e.kind === 'mood' && e.moodScore !== undefined ? faces[e.moodScore] : '',
                      moodText(e, lang),
                      e.situation,
                      e.automaticThoughts,
                      e.actions,
                      e.alternativeThought,
                      e.impulse,
                      e.trigger,
                      e.kind === 'dbt' ? e.skillsUsed?.join(', ') : '',
                      e.outcome,
                      e.note,
                      ...e.emotions.map((x) => x.name + ' ' + x.intensity),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </span>
                <button aria-label={t('Editar', 'Edit')} onClick={() => start(e.kind, e)}>
                  <Pencil size={16} />
                </button>
                <button
                  aria-label={t('Excluir', 'Delete')}
                  onClick={() => {
                    if (confirm(t('Excluir registro?', 'Delete entry?')))
                      update({ entries: data.entries.filter((x) => x.id !== e.id) })
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}
          />
          <div className="pt-actions">
            {(['pdf', 'csv', 'json'] as const).map((f) => (
              <button key={f} onClick={() => exportHistory(f)}>
                <Share2 size={14} /> {f.toUpperCase()}
              </button>
            ))}
          </div>
        </article>
      ) : tab === 2 ? (
        <article className="pt-card">
          <div className="pt-heading">
            <h2>
              <BookOpen size={20} /> {tabs[2]}
            </h2>
            <button onClick={receive}>{t('Receber', 'Receive')}</button>
          </div>
          <EvolutionExport data={data} lang={lang} />
          {data.assignments.map((a) => (
            <button className="pt-row" key={a.id} onClick={() => openForm(a)}>
              {a.instrument.name} ·{' '}
              {data.responses.some((r) => r.assignmentId === a.id && !r.isDraft)
                ? t('Respondido', 'Completed')
                : a.dueDate && Date.parse(a.dueDate) < Date.now()
                  ? t('Atrasado', 'Overdue')
                  : t('Pendente', 'Pending')}
              <ChevronRight size={16} />
            </button>
          ))}
          <h3>{t('Outros instrumentos', 'Other instruments')}</h3>
          {catalog.map((i) => (
            <button
              className="pt-row"
              key={i.id}
              onClick={() => {
                const a = {
                  id: id(),
                  patientId: 'self',
                  instrument: i,
                  respondentType: 'patient' as const,
                  showChartToPatient: true,
                  recurring: true,
                }
                update({ assignments: [a, ...data.assignments] })
                setAssignment(a.id)
                setStep(0)
                setAnswers([])
                setNote('')
              }}
            >
              {i.name}
              <ChevronRight size={16} />
            </button>
          ))}
          {data.responses
            .filter((r) => !r.isDraft)
            .map((r) => {
              const a = data.assignments.find((x) => x.id === r.assignmentId)
              return a ? (
                <div className="pt-row" key={r.id}>
                  <span>
                    {a.instrument.name} · {new Date(r.submittedAt).toLocaleDateString(lang)}
                    <small>{r.patientNote}</small>
                  </span>
                  <button
                    onClick={() => share({ kind: 'return', responses: [r], assignments: [a] })}
                  >
                    {t('Devolver', 'Return')}
                  </button>
                  <button onClick={() => responsePDF(a, r)}>PDF</button>
                  {a.showChartToPatient &&
                    a.instrument.items.some(
                      (it) => it.type === 'choice' || it.type === 'slider',
                    ) && <span>{score(a.instrument, r.answers).total}</span>}
                </div>
              ) : null
            })}
          {lastReturn && (
            <div className="pt-actions">
              <button
                className="pt-primary"
                onClick={() => {
                  const a = data.assignments.find((v) => v.id === lastReturn.assignmentId)
                  if (a) share({ kind: 'return', responses: [lastReturn], assignments: [a] })
                }}
              >
                {t('Compartilhar resposta concluída', 'Share completed response')}
              </button>
              <button onClick={() => setLastReturn(null)}>×</button>
            </div>
          )}
          {visibleSeries.length > 0 && (
            <label>
              {t('Período do gráfico', 'Chart period')}{' '}
              <select value={chartDays} onChange={(e) => setChartDays(+e.target.value)}>
                <option value={0}>{t('Desde o início', 'All time')}</option>
                <option value={7}>7d</option>
                <option value={30}>30d</option>
              </select>
            </label>
          )}
          {visibleSeries
            .filter((s) => s.points.length > 0)
            .map((s) => (
              <div key={s.assignment.id}>
                <h3>{s.assignment.instrument.name}</h3>
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={s.points}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Line dataKey="score" stroke="#147d73" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ))}
        </article>
      ) : tab === 3 ? (
        <article className="pt-card">
          <h2>{tabs[3]}</h2>
          {gasPoints.length > 0 && (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={gasPoints}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Line dataKey="score" stroke="#147d73" />
              </LineChart>
            </ResponsiveContainer>
          )}
          {data.goals.map((g) => (
            <button
              className="pt-row"
              key={g.id}
              onClick={() => {
                setGoalId(g.id)
                setLevel(g.evaluations.at(-1)?.level ?? g.baselineLevel)
              }}
            >
              {g.title}
              <ChevronRight size={16} />
            </button>
          ))}
          {data.goals.map((g) => (
            <button key={'share-' + g.id} onClick={() => share({ kind: 'return', goals: [g] })}>
              {t('Compartilhar meta', 'Share goal')} · {g.title}
            </button>
          ))}
        </article>
      ) : null}
    </section>
  )
}
