import { savePDF } from './files'
import { useState } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  ReferenceArea,
  BarChart,
  Bar,
} from 'recharts'
import { jsPDF } from 'jspdf'
import { Users, Plus, Send, Download, Upload, AlertTriangle, Target, BarChart3 } from 'lucide-react'
import { catalog, score, type Instrument } from './engine'
import Editor from './Editor'
import { distribution, gasTScore, type GasLevel } from './gas'
import type { Props, Person, Goal, Assignment } from './types'
import {
  AssistantPanel,
  FormulationPanel,
  MedicationPanel,
  MoodPanel,
  moodText,
  spanText,
} from './CarePanels'
import { active, clip, episodeName, formulationFields, toDay } from './course'
import './clinical.css'

const quantitative = (i: Instrument) =>
  i.items.some((item) => item.type === 'choice' || item.type === 'slider')
type Care = 'summary' | 'mood' | 'medications' | 'scales' | 'formulation' | 'ai'
const uid = () => crypto.randomUUID()
const now = () => new Date().toISOString()
const date = (s: string) => new Date(s).toLocaleDateString()
export default function Clinical({ data, update, share, receive, lang }: Props) {
  const en = lang === 'en-US'
  const t = (pt: string, eng: string) => (en ? eng : pt)
  const [tab, setTab] = useState<'patients' | 'groups' | 'editor'>('patients')
  const [selected, setSelected] = useState('')
  const [care, setCare] = useState<Care>('summary')
  const [name, setName] = useState('')
  const [demand, setDemand] = useState('')
  const [tags, setTags] = useState('')
  const [strongOnly, strongFilter] = useState(false)
  const [search, setSearch] = useState('')
  const [archived, setArchived] = useState(false)
  const [instrument, setInstrument] = useState('')
  const [respondent, setRespondent] = useState<'patient' | 'informant'>('patient')
  const [visible, setVisible] = useState(false)
  const [recurring, setRecurring] = useState(false)
  const [extra, setExtra] = useState<string[]>([])
  const [sendGoals, setSendGoals] = useState(false)
  const [due, setDue] = useState('')
  const [period, setPeriod] = useState(30)
  const [goalTitle, setGoalTitle] = useState('')
  const [levels, setLevels] = useState(['', '', '', '', ''])
  const [weight, setWeight] = useState(1)
  const [baseline, setBaseline] = useState(-2)
  const [groupName, setGroupName] = useState('')
  const [anonymous, setAnonymous] = useState(true)
  const [groupId, setGroupId] = useState('')
  const [omitScales, omit] = useState<string[]>([])
  const [compareA, setCompareA] = useState('')
  const [compareB, setCompareB] = useState('')
  const [message, setMessage] = useState('')
  const [include, setInclude] = useState({
    scores: true,
    mood: true,
    thoughts: false,
    goals: true,
    medications: true,
    formulation: false,
  })
  const all = [...catalog, ...data.custom.filter((c) => !catalog.some((i) => i.id === c.id))]
  const inst = all.find((i) => i.id === instrument)
  const person = data.patients.find((p) => p.id === selected)
  const group = data.groups.find((g) => g.id === groupId)
  const cutoff = period ? Date.now() - period * 86400000 : 0
  const responses = data.responses.filter(
    (r) => !r.isDraft && new Date(r.submittedAt).getTime() >= cutoff,
  )
  const patientResponses = responses.filter(
    (r) =>
      r.patientId === selected && !data.assignments.find((a) => a.id === r.assignmentId)?.groupId,
  )
  const completed = patientResponses
    .flatMap((r) => {
      const a = data.assignments.find((a) => a.id === r.assignmentId)
      if (!a) return []
      try {
        return [{ ...r, result: score(a.instrument, r.answers), assignment: a }]
      } catch {
        return []
      }
    })
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
  const scored = completed.filter((r) => quantitative(r.assignment.instrument))
  const entries = data.entries.filter(
    (e) => e.patientId === selected && new Date(e.timestamp).getTime() >= cutoff,
  )
  const goals = data.goals.filter((g) => g.patientId === selected)
  const today = toDay(Date.now())
  const faceEntries = entries.filter((e) => e.kind === 'mood' && e.moodScore !== undefined)
  // The header and the assistant text cover the whole record, not only the period.
  const lastMood = data.entries
    .filter(
      (e) =>
        e.patientId === selected &&
        e.kind === 'mood' &&
        (e.polarity !== undefined || e.sleepHours !== undefined),
    )
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0]
  const allScores = data.responses
    .flatMap((r) => {
      const a = data.assignments.find((x) => x.id === r.assignmentId)
      if (r.isDraft || r.patientId !== selected || !a || a.groupId || !quantitative(a.instrument))
        return []
      try {
        const { total, severity } = score(a.instrument, r.answers)
        return [{ name: a.instrument.name, time: Date.parse(r.submittedAt), total, severity }]
      } catch {
        return []
      }
    })
    .sort((a, b) => a.time - b.time)
  const lastScore = allScores.at(-1)
  const shortDay = (v: string | number) =>
    new Date(v).toLocaleDateString(lang, { day: '2-digit', month: '2-digit' })
  const inPeriod = (x: { patientId: string; start: string; end?: string }) =>
    x.patientId === selected && !!clip(x, cutoff, Date.now())
  const episodes = data.episodes.filter(inPeriod).sort((a, b) => a.start.localeCompare(b.start))
  const medications = data.medications
    .filter(inPeriod)
    .sort((a, b) => a.start.localeCompare(b.start))
  const openEpisodes = data.episodes.filter((e) => e.patientId === selected && active(e, today))
  const currentMeds = data.medications.filter((m) => m.patientId === selected && active(m, today))
  const careTabs: [Care, string][] = [
    ['summary', t('Resumo', 'Summary')],
    ['mood', t('Humor', 'Mood')],
    ['medications', t('Medicamentos', 'Medications')],
    ['scales', t('Escalas', 'Scales')],
    ['formulation', t('Formulação', 'Formulation')],
    ['ai', t('IA', 'AI')],
  ]
  const risks = scored.flatMap((r) =>
    r.result.risks.map(
      (x) => date(r.submittedAt) + ' · ' + r.assignment.instrument.name + ' · ' + x,
    ),
  )
  const strong = entries.filter((e) => e.kind === 'rpd' && e.isStrongThought)
  const recentStrong = strong.filter(
    (e) => Date.parse(e.timestamp) >= Date.now() - 7 * 86400000,
  ).length
  const priorStrong = data.entries.filter(
    (e) =>
      e.patientId === selected &&
      e.kind === 'rpd' &&
      e.isStrongThought &&
      Date.parse(e.timestamp) >= Date.now() - 14 * 86400000 &&
      Date.parse(e.timestamp) < Date.now() - 7 * 86400000,
  ).length
  if (recentStrong > priorStrong)
    risks.push(
      t(
        'Pensamentos fortes · semana anterior e últimos 7 dias',
        'Strong thoughts · previous and most recent 7 days',
      ) +
        ' · ' +
        priorStrong +
        ' → ' +
        recentStrong,
    )
  const regressions = scored
    .filter(
      (r, i) =>
        i > 0 &&
        scored
          .slice(0, i)
          .some(
            (p) =>
              p.assignment.instrument.id === r.assignment.instrument.id &&
              p.participant === r.participant &&
              p.assignment.respondentType === r.assignment.respondentType,
          ),
    )
    .flatMap((r) => {
      const prior = [...scored]
        .reverse()
        .find(
          (p) =>
            p.submittedAt < r.submittedAt &&
            p.assignment.instrument.id === r.assignment.instrument.id &&
            p.assignment.respondentType === r.assignment.respondentType &&
            p.participant === r.participant,
        )
      if (
        prior &&
        ['phq9', 'phq9-br'].includes(r.assignment.instrument.id) &&
        Number(r.answers[8]) > Number(prior.answers[8])
      )
        risks.push('PHQ-9 · Item 9 · ' + prior.answers[8] + ' → ' + r.answers[8])
      return prior && r.result.rank > prior.result.rank
        ? [
            r.assignment.instrument.name +
              ' · ' +
              date(r.submittedAt) +
              ' · ' +
              prior.result.severity +
              ' → ' +
              r.result.severity,
          ]
        : []
    })
  const emotionCounts = Object.entries(
    entries
      .flatMap((e) => e.emotions ?? [])
      .reduce<Record<string, number>>((acc, e) => {
        acc[e.name] = (acc[e.name] || 0) + 1
        return acc
      }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }))
  const instrumentCharts = [...new Set(scored.map((r) => r.assignment.instrument.id))].map((id) => {
    const rows = scored.filter((r) => r.assignment.instrument.id === id)
    const points = Object.entries(
      rows.reduce<Record<string, Record<string, string | number>>>((acc, r) => {
        const d = r.submittedAt.slice(0, 10)
        acc[d] ??= { date: d }
        acc[d][r.assignment.respondentType + (r.participant ? ' · ' + r.participant : '')] =
          r.result.total
        return acc
      }, {}),
    ).map(([, v]) => v)
    return { instrument: rows[0].assignment.instrument, points }
  })
  function addPerson(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const p: Person = {
      id: uid(),
      name: name.trim(),
      demand,
      tags: tags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      active: true,
      createdAt: now(),
    }
    update({ patients: [...data.patients, p] })
    setVisible(false)
    setSendGoals(false)
    setExtra([])
    setSelected(p.id)
    setCare('summary')
    setName('')
    setDemand('')
    setTags('')
    setMessage('')
  }
  function assign() {
    if (!inst || (!person && tab !== 'groups')) return
    const target = tab === 'groups' ? group?.id : person?.id
    if (!target) return
    if (tab === 'groups' && group?.instrumentId !== inst.id) return
    const instruments =
      tab === 'groups'
        ? [inst]
        : [inst, ...all.filter((i) => extra.includes(i.id) && i.id !== inst.id)]
    const assignments: Assignment[] = instruments.map((i) => ({
      id: uid(),
      patientId: target,
      instrument: i,
      respondentType: respondent,
      showChartToPatient: visible && quantitative(i),
      dueDate: due || undefined,
      recurring,
      ...(tab === 'groups' ? { groupId: target, anonymous: group?.anonymous } : {}),
    }))
    update({ assignments: [...data.assignments, ...assignments] })
    share({
      kind: 'assign',
      assignments,
      goals: tab === 'groups' || respondent === 'informant' || !sendGoals ? [] : goals,
    })
  }
  function addGoal(e: React.FormEvent) {
    e.preventDefault()
    if (!person || !goalTitle.trim() || levels.some((x) => !x.trim()) || weight <= 0) return
    const g: Goal = {
      id: uid(),
      patientId: person.id,
      title: goalTitle.trim(),
      levels,
      baselineLevel: baseline,
      weight,
      evaluations: [],
    }
    update({ goals: [...data.goals, g] })
    setGoalTitle('')
    setLevels(['', '', '', '', ''])
  }
  const gasHistory = Object.entries(
    goals
      .flatMap((g) => g.evaluations.map((e) => e.timestamp.slice(0, 10)))
      .sort()
      .reduce<Record<string, boolean>>((a, d) => {
        a[d] = true
        return a
      }, {}),
  ).map(([d]) => {
    const obs = goals.flatMap((g) => {
      const ev = [...g.evaluations]
        .filter((e) => e.timestamp.slice(0, 10) <= d)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0]
      return ev ? [{ level: ev.level as GasLevel, weight: g.weight }] : []
    })
    return { date: d, t: obs.length ? gasTScore(obs, data.rho) : 50 }
  })
  function report(isGroup = false) {
    const pdf = new jsPDF()
    const lines: string[] = [
      isGroup
        ? t('Relatório de grupo anonimizado', 'Anonymous group report')
        : t('Relatório longitudinal', 'Longitudinal report'),
      date(now()),
      '',
    ]
    if (isGroup) {
      if (!group) return
      const vals = groupValues()
      if (!vals.length) return
      const stats = distribution(vals)
      lines.push(
        ...summary,
        'N: ' + stats.count,
        'Mean: ' + stats.mean.toFixed(2),
        'Median: ' + stats.median,
        'Q1: ' + stats.q1,
        'Q3: ' + stats.q3,
      )
    } else {
      if (!person) return
      lines.push(person.name, '')
      if (include.scores)
        scored
          .filter((r) => !omitScales.includes(r.assignment.instrument.id))
          .forEach((r) =>
            lines.push(
              date(r.submittedAt) +
                ' ' +
                r.assignment.instrument.name +
                ' ' +
                r.result.total +
                ' · ' +
                r.result.severity,
            ),
          )
      if (include.scores)
        completed
          .filter((r) => !quantitative(r.assignment.instrument))
          .forEach((r) =>
            lines.push(
              date(r.submittedAt) + ' ' + r.assignment.instrument.name,
              ...r.answers.map((v, i) => r.assignment.instrument.items[i].text + ' — ' + v),
            ),
          )
      if (include.mood)
        entries
          .filter((e) => e.kind === 'mood')
          .forEach((e) =>
            lines.push(
              date(e.timestamp) +
                ' ' +
                t('Humor', 'Mood') +
                ': ' +
                [e.moodScore !== undefined && e.moodScore + ' (0-4)', moodText(e, lang)]
                  .filter(Boolean)
                  .join(', '),
            ),
          )
      if (include.mood)
        episodes.forEach((e) =>
          lines.push(
            t('Episódio', 'Episode') + ': ' + episodeName(e.kind, lang) + ' ' + spanText(e, lang),
          ),
        )
      if (include.medications)
        medications.forEach((m) =>
          lines.push(
            t('Medicamento', 'Medication') +
              ': ' +
              [m.name, m.dose].filter(Boolean).join(' ') +
              ' ' +
              spanText(m, lang),
          ),
        )
      const formulation = data.formulations.find((f) => f.patientId === selected)
      if (include.formulation && formulation)
        formulationFields(lang)
          .filter(([k]) => formulation[k].trim())
          .forEach(([k, label]) => lines.push(label + ': ' + formulation[k]))
      if (include.thoughts)
        entries
          .filter((e) => e.kind === 'rpd')
          .forEach((e) =>
            lines.push(
              date(e.timestamp) + ' ' + (e.situation || '') + ' ' + (e.automaticThoughts || ''),
            ),
          )
      if (include.goals)
        gasHistory.forEach((g) => lines.push(g.date + ' · GAS T-score ' + g.t.toFixed(2)))
      if (include.goals)
        goals.forEach((g) =>
          lines.push(
            g.title +
              ' · ' +
              g.evaluations.map((v) => date(v.timestamp) + ': ' + v.level).join(', '),
          ),
        )
    }
    // The built-in PDF fonts have no U+2212 minus sign.
    const clean = (s: string) => s.replace(/[\u0000-\u001f]/g, ' ').replaceAll('−', '-')
    let y = 18
    for (const line of lines) {
      const wrapped = pdf.splitTextToSize(clean(line), 174) as string[]
      for (const part of wrapped) {
        if (y > 278) {
          pdf.addPage()
          y = 18
        }
        pdf.text(part, 18, y)
        y += 7
      }
    }
    if (!isGroup) {
      const series: { label: string; values: number[] }[] = []
      if (include.scores)
        instrumentCharts
          .filter(({ instrument }) => !omitScales.includes(instrument.id))
          .forEach(({ instrument: i }) =>
            series.push({
              label: i.name,
              values: scored
                .filter((r) => r.assignment.instrument.id === i.id)
                .map((r) => r.result.total),
            }),
          )
      if (include.mood)
        series.push({
          label: t('Humor, de 0 a 4', 'Mood, 0 to 4'),
          values: entries
            .filter((e) => e.kind === 'mood')
            .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
            .flatMap((e) => (e.moodScore === undefined ? [] : [e.moodScore])),
        })
      if (include.mood)
        for (const [key, label] of [
          ['polarity', t('Oscilação do humor, de -5 a +5', 'Mood oscillation, -5 to +5')],
          ['sleepHours', t('Horas de sono', 'Hours of sleep')],
        ] as const)
          series.push({
            label,
            values: entries
              .filter((e) => e.kind === 'mood')
              .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
              .flatMap((e) => (e[key] === undefined ? [] : [e[key]])),
          })
      if (include.goals) series.push({ label: 'GAS T-score', values: gasHistory.map((g) => g.t) })
      for (const seriesItem of series) {
        if (!seriesItem.values.length) continue
        pdf.addPage()
        pdf.setFontSize(14)
        pdf.text(seriesItem.label.slice(0, 90), 18, 22)
        const vs = seriesItem.values,
          low = Math.min(...vs),
          high = Math.max(...vs)
        const py = (v: number) => 95 - (55 * (v - low)) / (high - low || 1)
        pdf.setDrawColor(120)
        pdf.line(22, 35, 22, 100)
        pdf.line(22, 100, 190, 100)
        pdf.setFontSize(9)
        pdf.text(String(high), 10, 40)
        pdf.text(String(low), 10, 95)
        pdf.setDrawColor(8, 127, 120)
        vs.forEach((v, i) => {
          const x = 24 + (160 * i) / Math.max(1, vs.length - 1)
          pdf.circle(x, py(v), 0.8, 'S')
          if (i)
            pdf.line(24 + (160 * (i - 1)) / Math.max(1, vs.length - 1), py(vs[i - 1]), x, py(v))
        })
      }
    }
    void savePDF(pdf, isGroup ? 'group-report.pdf' : 'clinical-report.pdf')
  }
  function groupValues() {
    return responses
      .filter((r) => data.assignments.some((a) => a.id === r.assignmentId && a.groupId === groupId))
      .flatMap((r) => {
        const a = data.assignments.find((a) => a.id === r.assignmentId)
        if (!a) return []
        try {
          return [score(a.instrument, r.answers).total]
        } catch {
          return []
        }
      })
  }
  const values = groupValues()
  const grouped = responses.flatMap((r) => {
    const a = data.assignments.find((x) => x.id === r.assignmentId && x.groupId === groupId)
    if (!a || !groupId) return []
    const result = score(a.instrument, r.answers)
    return [{ id: r.id, participant: r.participant, ...result }]
  })
  const summary = [...new Set(grouped.map((r) => r.severity))].map(
    (l) => l + ' · ' + grouped.filter((r) => r.severity === l).length,
  )
  summary.push(t('Com alerta', 'Flagged') + ' · ' + grouped.filter((r) => r.risks.length).length)
  const panel = { data, person: person!, update, lang }
  const assignmentControls = (
    <div className="clinical-controls">
      <label>
        {t('Instrumento', 'Instrument')}
        <select
          disabled={tab === 'groups'}
          value={instrument}
          onChange={(e) => {
            setInstrument(e.target.value)
            setExtra((x) => x.filter((id) => id !== e.target.value))
          }}
        >
          <option value="">—</option>
          {all.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Respondente', 'Respondent')}
        <select
          value={respondent}
          onChange={(e) => setRespondent(e.target.value as 'patient' | 'informant')}
        >
          <option value="patient">{t('Paciente', 'Patient')}</option>
          <option value="informant">{t('Informante', 'Informant')}</option>
        </select>
      </label>
      <label>
        {t('Prazo', 'Due date')}
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </label>
      {tab !== 'groups' && (
        <label>
          {t('Instrumentos adicionais', 'Additional instruments')}
          <select
            value=""
            onChange={(e) => {
              if (e.target.value && !extra.includes(e.target.value))
                setExtra([...extra, e.target.value])
            }}
          >
            <option value="">+</option>
            {all
              .filter((i) => i.id !== instrument && !extra.includes(i.id))
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
          </select>
          {extra.map((id) => (
            <span key={id}>
              {all.find((i) => i.id === id)?.name}{' '}
              <button type="button" onClick={() => setExtra(extra.filter((x) => x !== id))}>
                ×
              </button>
            </span>
          ))}
        </label>
      )}
      <label className="clinical-check">
        <input
          type="checkbox"
          checked={recurring}
          onChange={(e) => setRecurring(e.target.checked)}
        />
        {t('Recorrente', 'Recurring')}
      </label>
      {tab !== 'groups' && respondent === 'patient' && (
        <label className="clinical-check">
          <input
            type="checkbox"
            checked={sendGoals}
            onChange={(e) => setSendGoals(e.target.checked)}
          />
          {t('Incluir metas', 'Include goals')}
        </label>
      )}
      <label className="clinical-check">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
        {t('Liberar gráfico', 'Show chart')}
      </label>
      <button disabled={!inst || (tab === 'groups' ? !group : !person)} onClick={assign}>
        <Send size={16} />
        {t('Gerar link / QR', 'Generate link / QR')}
      </button>
    </div>
  )
  return (
    <section className="clinical">
      <div className="clinical-heading">
        <div>
          <span className="clinical-eyebrow">
            OPENMETRIA · {t('ESPAÇO CLÍNICO', 'CLINICAL SPACE')}
          </span>
          <h1>{t('Painel profissional', 'Clinician dashboard')}</h1>
          <p>
            {t(
              'Acompanhe pacientes e medidas neste dispositivo.',
              'Follow patients and measurements on this device.',
            )}
          </p>
        </div>
        <button className="clinical-outline" onClick={receive}>
          <Upload size={16} />
          {t('Importar retorno', 'Import return')}
        </button>
      </div>
      <nav className="clinical-tabs">
        {(['patients', 'groups', 'editor'] as const).map((v, i) => (
          <button
            key={v}
            className={tab === v ? 'active' : ''}
            onClick={() => {
              setTab(v)
              setGroupId('')
              setRespondent('patient')
              setVisible(false)
              setMessage('')
            }}
          >
            {
              [
                t('Pacientes', 'Patients'),
                t('Grupos', 'Groups'),
                t('Criar instrumento', 'Create instrument'),
              ][i]
            }
          </button>
        ))}
      </nav>
      {tab === 'editor' && (
        <Editor
          lang={lang}
          onSave={(i: Instrument) => {
            if (all.some((c) => c.id === i.id)) {
              setMessage(t('Identificador já existente.', 'Identifier already exists.'))
              return
            }
            update({ custom: [...data.custom, i] })
            setMessage(t('Instrumento salvo.', 'Instrument saved.'))
          }}
        />
      )}
      {message && <p role="status">{message}</p>}
      {tab === 'patients' && (
        <div className="clinical-grid">
          <aside className="clinical-card">
            <h2>
              <Users size={20} />
              {t('Diretório', 'Directory')}
            </h2>
            <input
              placeholder={t('Buscar nome ou tag', 'Search name or tag')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <label className="clinical-check">
              <input
                type="checkbox"
                checked={archived}
                onChange={(e) => setArchived(e.target.checked)}
              />
              {t('Mostrar arquivados', 'Show archived')}
            </label>
            {data.patients
              .filter(
                (p) =>
                  (p.active || archived) &&
                  [p.name, ...p.tags].join(' ').toLowerCase().includes(search.toLowerCase()),
              )
              .map((p) => (
                <button
                  key={p.id}
                  className={'clinical-person ' + (p.id === selected ? 'selected' : '')}
                  onClick={() => {
                    setSelected(p.id)
                    setCare('summary')
                    setVisible(false)
                    setSendGoals(false)
                    setExtra([])
                  }}
                >
                  <strong>{p.name}</strong>
                  <small>
                    {p.tags.join(' · ')} {!p.active && '· ' + t('Arquivado', 'Archived')}
                  </small>
                </button>
              ))}
            <details>
              <summary>
                <Plus size={16} /> {t('Novo paciente', 'New patient')}
              </summary>
              <form onSubmit={addPerson}>
                <label>
                  {t('Nome ou pseudônimo', 'Name or pseudonym')}
                  <input required value={name} onChange={(e) => setName(e.target.value)} />
                </label>
                <label>
                  {t('Demanda', 'Presenting concern')}
                  <input value={demand} onChange={(e) => setDemand(e.target.value)} />
                </label>
                <label>
                  Tags
                  <input value={tags} onChange={(e) => setTags(e.target.value)} />
                </label>
                <button>{t('Salvar', 'Save')}</button>
              </form>
            </details>
          </aside>
          <main>
            {person ? (
              <>
                <div className="care-cards">
                  <div className="clinical-card">
                    <div className="clinical-row">
                      <h2>{person.name}</h2>
                      <button
                        className="clinical-outline"
                        onClick={() =>
                          update({
                            patients: data.patients.map((p) =>
                              p.id === person.id ? { ...p, active: !p.active } : p,
                            ),
                          })
                        }
                      >
                        {person.active ? t('Arquivar', 'Archive') : t('Reativar', 'Restore')}
                      </button>
                    </div>
                    <p>{person.demand}</p>
                    <small>
                      {data.assignments.filter((a) => a.patientId === selected).length}{' '}
                      {t('instrumentos atribuídos', 'assigned instruments')} · {goals.length}{' '}
                      {t('metas', 'goals')}
                    </small>
                  </div>
                  <div className="clinical-card">
                    <h2>{t('Últimos registros', 'Latest records')}</h2>
                    {lastMood && (
                      <p>
                        <strong>{t('Humor', 'Mood')}</strong>, {shortDay(lastMood.timestamp)}:{' '}
                        {moodText(lastMood, lang)}
                      </p>
                    )}
                    {lastScore && (
                      <p>
                        <strong>{lastScore.name}</strong>, {shortDay(lastScore.time)}:{' '}
                        {lastScore.total} · {lastScore.severity}
                      </p>
                    )}
                    {openEpisodes.map((e) => (
                      <p key={e.id}>
                        <strong>{t('Episódio em curso', 'Ongoing episode')}</strong>:{' '}
                        {episodeName(e.kind, lang)}
                      </p>
                    ))}
                    {!lastMood && !lastScore && !openEpisodes.length && (
                      <p>{t('Sem registros.', 'No records.')}</p>
                    )}
                  </div>
                  <div className="clinical-card">
                    <h2>{t('Em uso', 'Current medication')}</h2>
                    {currentMeds.length ? (
                      currentMeds.map((m) => (
                        <p key={m.id}>
                          <strong>{m.name}</strong> {m.dose}
                        </p>
                      ))
                    ) : (
                      <p>{t('Nenhum medicamento registrado.', 'No medication recorded.')}</p>
                    )}
                  </div>
                </div>
                <nav className="care-tabs" aria-label={t('Seções do paciente', 'Patient sections')}>
                  {careTabs.map(([id, label]) => (
                    <button
                      key={id}
                      aria-current={care === id ? 'true' : undefined}
                      onClick={() => setCare(id)}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
                {care === 'summary' && (
                  <>
                    <div className="clinical-card">
                      <div className="clinical-row">
                        <h2>{t('Resumo do período', 'Period summary')}</h2>
                        <select value={period} onChange={(e) => setPeriod(+e.target.value)}>
                          {[7, 30, 90, 0].map((n) => (
                            <option key={n} value={n}>
                              {n ? n + 'd' : t('Tudo', 'All')}
                            </option>
                          ))}
                        </select>
                      </div>
                      {(risks.length > 0 || strong.length > 0 || regressions.length > 0) && (
                        <div className="clinical-alert">
                          <strong>
                            <AlertTriangle size={16} />{' '}
                            {t('Pontos de atenção', 'Points of attention')}
                          </strong>
                          {[
                            ...risks,
                            ...regressions,
                            ...strong.map(
                              (e) =>
                                date(e.timestamp) + ' · ' + t('Pensamento forte', 'Strong thought'),
                            ),
                          ].map((r, i) => (
                            <p key={i}>{r}</p>
                          ))}
                        </div>
                      )}
                      <h3>{t('Linha do tempo', 'Timeline')}</h3>
                      <label className="clinical-check">
                        <input
                          type="checkbox"
                          checked={strongOnly}
                          onChange={(e) => strongFilter(e.target.checked)}
                        />
                        {t('Só pensamentos fortes', 'Strong thoughts only')}
                      </label>
                      {[
                        ...entries
                          .filter((e) => !strongOnly || e.isStrongThought)
                          .map((e) => ({
                            at: e.timestamp,
                            id: e.id,
                            label:
                              (e.isStrongThought ? '⚑ ' : '') +
                              e.kind.toUpperCase() +
                              ' · ' +
                              (e.situation ||
                                e.impulse ||
                                [e.moodScore, moodText(e, lang)]
                                  .filter((v) => v !== undefined && v !== '')
                                  .join(' · ') ||
                                '0'),
                            body: [
                              e.note,
                              e.automaticThoughts,
                              e.actions,
                              e.alternativeThought,
                              e.cognitiveDistortions?.join(', '),
                              e.emotions.map((v) => v.name + ' ' + v.intensity).join(', '),
                              e.trigger,
                              e.skillsUsed?.join(', '),
                              e.outcome,
                              e.kind === 'dbt' ? String(e.intensity) + '/10' : '',
                            ],
                          })),
                        ...(strongOnly
                          ? []
                          : completed.map((r) => ({
                              at: r.submittedAt,
                              id: r.id,
                              label: !quantitative(r.assignment.instrument)
                                ? r.assignment.instrument.name
                                : r.assignment.instrument.name +
                                  ' · ' +
                                  r.result.total +
                                  ' · ' +
                                  r.result.severity,
                              body: [
                                r.patientNote,
                                r.participant,
                                ...Object.entries(r.result.subscales).map(
                                  ([k, v]) => k + ' · ' + v,
                                ),
                                ...r.answers.map((value, i) => {
                                  const item = r.assignment.instrument.items[i]
                                  return (
                                    item.text + ' — ' + (item.options?.[Number(value)] ?? value)
                                  )
                                }),
                              ],
                            }))),
                        ...(strongOnly
                          ? []
                          : goals.flatMap((g) =>
                              g.evaluations
                                .filter((v) => Date.parse(v.timestamp) >= cutoff)
                                .map((v) => ({
                                  at: v.timestamp,
                                  id: g.id + v.timestamp,
                                  label: 'GAS · ' + g.title + ' · ' + v.level,
                                  body: [g.levels[v.level + 2]],
                                })),
                            )),
                      ]
                        .sort((a, b) => b.at.localeCompare(a.at))
                        .map((e) => (
                          <details key={e.id}>
                            <summary>
                              {date(e.at)} · {e.label}
                            </summary>
                            {e.body.filter(Boolean).map((x, i) => (
                              <p key={i}>{x}</p>
                            ))}
                          </details>
                        ))}
                    </div>
                    <div className="clinical-card">
                      <h2>
                        <Download size={18} />
                        {t('Relatório PDF', 'PDF report')}
                      </h2>
                      {(Object.keys(include) as (keyof typeof include)[]).map((k) => (
                        <label className="clinical-check" key={k}>
                          <input
                            type="checkbox"
                            checked={include[k]}
                            onChange={(e) => setInclude({ ...include, [k]: e.target.checked })}
                          />
                          {
                            {
                              scores: t('Escalas', 'Scales'),
                              mood: t('Humor', 'Mood'),
                              thoughts: 'RPD',
                              goals: 'GAS',
                              medications: t('Medicamentos', 'Medications'),
                              formulation: t('Formulação', 'Formulation'),
                            }[k]
                          }
                        </label>
                      ))}
                      {include.scores &&
                        instrumentCharts.map(({ instrument: i }) => (
                          <label key={i.id} className="clinical-check">
                            <input
                              type="checkbox"
                              checked={!omitScales.includes(i.id)}
                              onChange={() =>
                                omit((o) =>
                                  o.includes(i.id) ? o.filter((id) => id !== i.id) : [...o, i.id],
                                )
                              }
                            />
                            {i.name}
                          </label>
                        ))}
                      <button onClick={() => report()}>{t('Exportar PDF', 'Export PDF')}</button>
                    </div>
                  </>
                )}
                {care === 'mood' && (
                  <>
                    <MoodPanel key={person.id} {...panel} />
                    {(faceEntries.length > 0 || emotionCounts.length > 0) && (
                      <div className="clinical-card">
                        <div className="clinical-row">
                          <h2>
                            <BarChart3 size={20} />
                            {t('Diário de humor e emoções', 'Mood and emotion diary')}
                          </h2>
                          <select value={period} onChange={(e) => setPeriod(+e.target.value)}>
                            {[7, 30, 90, 0].map((n) => (
                              <option key={n} value={n}>
                                {n ? n + 'd' : t('Tudo', 'All')}
                              </option>
                            ))}
                          </select>
                        </div>
                        {faceEntries.length > 0 && (
                          <h3>{t('Escala de rostos, de 0 a 4', 'Five-face scale, 0 to 4')}</h3>
                        )}
                        {faceEntries.length > 0 && (
                          <ResponsiveContainer width="100%" height={180}>
                            <LineChart
                              data={[...faceEntries]
                                .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
                                .map((e) => ({
                                  date: e.timestamp.slice(0, 10),
                                  mood: e.moodScore,
                                }))}
                            >
                              <XAxis dataKey="date" />
                              <YAxis />
                              <Tooltip />
                              <Line dataKey="mood" stroke="#087f78" />
                            </LineChart>
                          </ResponsiveContainer>
                        )}
                        {emotionCounts.length > 0 && (
                          <>
                            <h3>{t('Frequência de emoções', 'Emotion frequency')}</h3>
                            <ResponsiveContainer width="100%" height={180}>
                              <BarChart data={emotionCounts}>
                                <XAxis dataKey="name" />
                                <YAxis allowDecimals={false} />
                                <Tooltip />
                                <Bar dataKey="count" fill="#087f78" />
                              </BarChart>
                            </ResponsiveContainer>
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
                {care === 'medications' && <MedicationPanel key={person.id} {...panel} />}
                {care === 'scales' && (
                  <>
                    <div className="clinical-card">
                      <h2>
                        <Send size={18} />
                        {t('Enviar instrumento', 'Assign instrument')}
                      </h2>
                      {assignmentControls}
                    </div>
                    <div className="clinical-card">
                      <div className="clinical-row">
                        <h2>
                          <BarChart3 size={20} />
                          {t('Evolução longitudinal', 'Longitudinal progress')}
                        </h2>
                        <select value={period} onChange={(e) => setPeriod(+e.target.value)}>
                          {[7, 30, 90, 0].map((n) => (
                            <option key={n} value={n}>
                              {n ? n + 'd' : t('Tudo', 'All')}
                            </option>
                          ))}
                        </select>
                      </div>
                      {instrumentCharts.map(({ instrument: i, points }) => (
                        <div key={i.id}>
                          <h3>{i.name}</h3>
                          <ResponsiveContainer width="100%" height={200}>
                            <LineChart data={points}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="date" />
                              <YAxis />
                              <Tooltip />
                              <Legend />
                              {(i.cutoffs ?? []).map(
                                (c, n, arr) =>
                                  n < arr.length - 1 && (
                                    <ReferenceArea
                                      key={c.min}
                                      y1={c.min}
                                      y2={arr[n + 1].min}
                                      fill="#dbece3"
                                      fillOpacity={0.35}
                                    />
                                  ),
                              )}
                              {[
                                ...new Set(
                                  points.flatMap((v) => Object.keys(v).filter((k) => k !== 'date')),
                                ),
                              ].map((k, n) => (
                                <Line
                                  key={k}
                                  dataKey={k}
                                  stroke={['#087f78', '#dc8c45', '#6962b4'][n % 3]}
                                  connectNulls
                                />
                              ))}
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      ))}
                      <h3>{t('Comparar avaliações', 'Compare assessments')}</h3>
                      {[0, 1].map((n) => (
                        <select
                          key={n}
                          value={n ? compareB : compareA}
                          onChange={(e) =>
                            n ? setCompareB(e.target.value) : setCompareA(e.target.value)
                          }
                        >
                          <option value="">—</option>
                          {scored.map((r) => (
                            <option key={r.id} value={r.id}>
                              {date(r.submittedAt)} · {r.assignment.instrument.name} ·{' '}
                              {r.result.total}
                            </option>
                          ))}
                        </select>
                      ))}
                      {(() => {
                        const a = scored.find((r) => r.id === compareA),
                          b = scored.find((r) => r.id === compareB)
                        return a &&
                          b &&
                          a.assignment.instrument.id === b.assignment.instrument.id ? (
                          <p>
                            Δ {(b.result.total - a.result.total).toFixed(2)} ·{' '}
                            {a.result.total
                              ? (
                                  ((b.result.total - a.result.total) / a.result.total) *
                                  100
                                ).toFixed(1) + '%'
                              : '—'}
                          </p>
                        ) : null
                      })()}
                    </div>
                    <div className="clinical-card">
                      <h2>
                        <Target size={20} /> GAS
                      </h2>
                      <form onSubmit={addGoal}>
                        <label>
                          {t('Meta', 'Goal')}
                          <input
                            required
                            value={goalTitle}
                            onChange={(e) => setGoalTitle(e.target.value)}
                          />
                        </label>
                        {levels.map((v, i) => (
                          <label key={i}>
                            {i - 2}
                            <input
                              required
                              value={v}
                              onChange={(e) =>
                                setLevels(levels.map((x, j) => (i === j ? e.target.value : x)))
                              }
                            />
                          </label>
                        ))}
                        <label>
                          {t('Linha de base', 'Baseline')}
                          <select value={baseline} onChange={(e) => setBaseline(+e.target.value)}>
                            {[-2, -1, 0, 1, 2].map((n) => (
                              <option key={n}>{n}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {t('Peso', 'Weight')}
                          <input
                            type="number"
                            min=".01"
                            step="any"
                            value={weight}
                            onChange={(e) => setWeight(+e.target.value)}
                          />
                        </label>
                        <button>{t('Adicionar meta', 'Add goal')}</button>
                      </form>
                      {goals.map((g) => (
                        <p key={g.id}>
                          <strong>{g.title}</strong> ·{' '}
                          {g.evaluations.at(-1)?.level ?? g.baselineLevel}
                        </p>
                      ))}
                      <label>
                        ρ
                        <input
                          type="number"
                          min="0"
                          max="1"
                          step=".1"
                          value={data.rho}
                          onChange={(e) => {
                            const n = +e.target.value
                            if (n >= 0 && n <= 1) update({ rho: n })
                          }}
                        />
                      </label>
                      {gasHistory.length > 0 && (
                        <ResponsiveContainer width="100%" height={180}>
                          <LineChart data={gasHistory}>
                            <XAxis dataKey="date" />
                            <YAxis />
                            <Tooltip />
                            <Line dataKey="t" stroke="#087f78" />
                          </LineChart>
                        </ResponsiveContainer>
                      )}
                      {goals.length > 0 && (
                        <button onClick={() => share({ kind: 'assign', goals, assignments: [] })}>
                          {t('Compartilhar metas', 'Share goals')}
                        </button>
                      )}
                    </div>
                  </>
                )}
                {care === 'formulation' && <FormulationPanel key={person.id} {...panel} />}
                {care === 'ai' && <AssistantPanel key={person.id} {...panel} scores={allScores} />}
              </>
            ) : (
              <div className="clinical-card">
                <Users size={24} />
                <p>{t('Selecione ou cadastre um paciente.', 'Select or add a patient.')}</p>
              </div>
            )}
          </main>
        </div>
      )}
      {tab === 'groups' && (
        <div className="clinical-card">
          <h2>
            <Users size={20} />
            {t('Coletas de grupo', 'Group collections')}
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!groupName.trim() || !inst) return
              const id = uid()
              update({
                groups: [
                  ...data.groups,
                  { id, name: groupName.trim(), instrumentId: inst.id, anonymous },
                ],
              })
              setGroupId(id)
              setGroupName('')
            }}
          >
            <label>
              {t('Nome do grupo', 'Group name')}
              <input required value={groupName} onChange={(e) => setGroupName(e.target.value)} />
            </label>
            <label>
              {t('Instrumento', 'Instrument')}
              <select
                required
                value={instrument}
                onChange={(e) => {
                  setGroupId('')
                  setInstrument(e.target.value)
                }}
              >
                <option value="">—</option>
                {all.filter(quantitative).map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="clinical-check">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
              />
              {t('Anônimo', 'Anonymous')}
            </label>
            <button>{t('Criar coleta', 'Create collection')}</button>
          </form>
          <select
            value={groupId}
            onChange={(e) => {
              setGroupId(e.target.value)
              setInstrument(data.groups.find((g) => g.id === e.target.value)?.instrumentId || '')
            }}
          >
            <option value="">—</option>
            {data.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          {group && (
            <>
              {assignmentControls}
              {values.length > 0 && (
                <>
                  <div className="clinical-stats">
                    {Object.entries(distribution(values)).map(([key, value]) => (
                      <div key={key}>
                        <small>
                          {{
                            count: t('Respostas', 'Responses'),
                            mean: t('Média', 'Mean'),
                            q1: 'Q1',
                            median: t('Mediana', 'Median'),
                            q3: 'Q3',
                          }[key] ?? key}
                        </small>
                        <strong>{Number(value).toFixed(key === 'count' ? 0 : 1)}</strong>
                      </div>
                    ))}
                  </div>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart
                      data={Object.entries(
                        values.reduce<Record<string, number>>((a, v) => {
                          a[v] = (a[v] || 0) + 1
                          return a
                        }, {}),
                      ).map(([score, count]) => ({ score, count }))}
                    >
                      <XAxis dataKey="score" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#087f78" />
                    </BarChart>
                  </ResponsiveContainer>
                  {summary.map((s) => (
                    <p key={s}>{s}</p>
                  ))}
                  {!group.anonymous &&
                    grouped.map((r) => (
                      <p key={r.id}>
                        {r.participant} · {r.total}
                      </p>
                    ))}
                  <button onClick={() => report(true)}>
                    {t('Exportar PDF anonimizado', 'Export anonymous PDF')}
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}
    </section>
  )
}
