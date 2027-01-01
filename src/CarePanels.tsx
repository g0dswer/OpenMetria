import { useState, type FormEvent } from 'react'
import { Copy, Pencil, Pill, Trash2 } from 'lucide-react'
import type { Data, Entry, Episode, EpisodeKind, Medication, Person, Props } from './types'
import {
  active,
  buildBrief,
  clip,
  episodeName,
  formulationFields,
  hours,
  moodPoints,
  rangeStart,
  showDay,
  signed,
  toDay,
  type BriefScore,
  type FormulationField,
} from './course'
import { MoodChart, PolaritySelect, RangePicker } from './MoodChart'

type Panel = {
  data: Data
  person: Person
  update: Props['update']
  lang: Props['lang']
}
const uid = () => crypto.randomUUID()
const words = (lang: Props['lang']) => (pt: string, en: string) => (lang === 'en-US' ? en : pt)
const localTime = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const kinds: EpisodeKind[] = ['depressive', 'hypomanic', 'manic', 'mixed']

function Buttons({
  what,
  onEdit,
  onDelete,
  lang,
}: {
  what: string
  onEdit: () => void
  onDelete: () => void
  lang: Props['lang']
}) {
  const t = words(lang)
  return (
    <>
      <button
        type="button"
        className="clinical-outline"
        aria-label={t('Editar ', 'Edit ') + what}
        onClick={onEdit}
      >
        <Pencil size={15} />
      </button>
      <button
        type="button"
        className="clinical-outline"
        aria-label={t('Excluir ', 'Delete ') + what}
        onClick={() => {
          if (confirm(t('Excluir definitivamente ', 'Permanently delete ') + what + '?')) onDelete()
        }}
      >
        <Trash2 size={15} />
      </button>
    </>
  )
}

type Span = { start: string; end: string }
function SpanFields({
  value,
  onChange,
  lang,
}: {
  value: Span
  onChange: (v: Span) => void
  lang: Props['lang']
}) {
  const t = words(lang)
  const today = toDay(Date.now())
  return (
    <>
      <label>
        {t('Início', 'Start')}
        <input
          type="date"
          required
          max={value.end || today}
          value={value.start}
          onChange={(e) => onChange({ ...value, start: e.target.value })}
        />
      </label>
      <label>
        {t('Término (vazio se em curso)', 'End (blank if ongoing)')}
        <input
          type="date"
          min={value.start}
          max={today}
          value={value.end}
          onChange={(e) => onChange({ ...value, end: e.target.value })}
        />
      </label>
    </>
  )
}
export const spanText = (s: { start: string; end?: string }, lang: Props['lang']) =>
  showDay(s.start, lang) +
  ' – ' +
  (s.end ? showDay(s.end, lang) : lang === 'en-US' ? 'ongoing' : 'em curso')

export function MoodPanel({ data, person, update, lang }: Panel) {
  const t = words(lang)
  const [months, setMonths] = useState(12)
  const [form, setForm] = useState<'mood' | 'episode' | ''>('')
  const [editing, setEditing] = useState('')
  const [at, setAt] = useState('')
  const [polarity, setPolarity] = useState('')
  const [sleep, setSleep] = useState('')
  const [note, setNote] = useState('')
  const [kind, setKind] = useState<EpisodeKind>('depressive')
  const [span, setSpan] = useState<Span>({ start: '', end: '' })
  const now = Date.now(),
    from = rangeStart(months, now)
  const mine = data.entries.filter((e) => e.patientId === person.id)
  const points = moodPoints(mine, from, now)
  const episodes = data.episodes.filter((e) => e.patientId === person.id)
  const byId = new Map(mine.map((e) => [e.id, e]))

  function openMood(e?: Entry) {
    setForm('mood')
    setEditing(e?.id ?? '')
    setAt(localTime(e ? new Date(e.timestamp) : new Date()))
    setPolarity(e?.polarity === undefined ? '' : String(e.polarity))
    setSleep(e?.sleepHours === undefined ? '' : String(e.sleepHours))
    setNote(e?.note ?? '')
  }
  function openEpisode(e?: Episode) {
    setForm('episode')
    setEditing(e?.id ?? '')
    setKind(e?.kind ?? 'depressive')
    setSpan({ start: e?.start ?? '', end: e?.end ?? '' })
    setNote(e?.note ?? '')
  }
  function saveMood(ev: FormEvent) {
    ev.preventDefault()
    const time = new Date(at)
    if (!at || time > new Date() || (!polarity && !sleep)) return
    const entry: Entry = {
      ...byId.get(editing),
      id: editing || uid(),
      patientId: person.id,
      timestamp: time.toISOString(),
      kind: 'mood',
      emotions: byId.get(editing)?.emotions ?? [],
      polarity: polarity ? Number(polarity) : undefined,
      sleepHours: sleep ? Number(sleep) : undefined,
      note: note.trim() || undefined,
      recordedBy: 'clinician',
      updatedAt: new Date().toISOString(),
    }
    update({ entries: [entry, ...data.entries.filter((e) => e.id !== entry.id)] })
    setForm('')
  }
  function saveEpisode(ev: FormEvent) {
    ev.preventDefault()
    if (!span.start || (span.end && span.end < span.start)) return
    const item: Episode = {
      id: editing || uid(),
      patientId: person.id,
      kind,
      start: span.start,
      end: span.end || undefined,
      note: note.trim() || undefined,
    }
    update({ episodes: [...data.episodes.filter((e) => e.id !== item.id), item] })
    setForm('')
  }
  const noteField = (
    <label>
      {t('Observação opcional', 'Optional note')}
      <input value={note} onChange={(e) => setNote(e.target.value)} />
    </label>
  )
  const actions = (disabled = false) => (
    <div className="clinical-controls">
      <button disabled={disabled}>{t('Salvar', 'Save')}</button>
      <button type="button" className="clinical-outline" onClick={() => setForm('')}>
        {t('Cancelar', 'Cancel')}
      </button>
    </div>
  )
  return (
    <div className="clinical-card">
      <div className="clinical-row">
        <RangePicker value={months} onChange={setMonths} lang={lang} />
        <div className="clinical-controls">
          <button onClick={() => openMood()}>{t('Registrar humor', 'Log mood')}</button>
          <button className="clinical-outline" onClick={() => openEpisode()}>
            {t('Registrar episódio', 'Log episode')}
          </button>
        </div>
      </div>
      {form === 'mood' && (
        <form className="care-form" onSubmit={saveMood}>
          <div className="care-fields">
            <label>
              {t('Data e hora', 'Date and time')}
              <input
                type="datetime-local"
                required
                max={localTime(new Date())}
                value={at}
                onChange={(e) => setAt(e.target.value)}
              />
            </label>
            <label>
              {t('Humor, de −5 a +5', 'Mood, −5 to +5')}
              <PolaritySelect value={polarity} onChange={setPolarity} lang={lang} />
            </label>
            <label>
              {t('Horas de sono', 'Hours of sleep')}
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
            {noteField}
          </div>
          {actions(!polarity && !sleep)}
        </form>
      )}
      {form === 'episode' && (
        <form className="care-form" onSubmit={saveEpisode}>
          <div className="care-fields">
            <label>
              {t('Tipo de episódio', 'Episode type')}
              <select value={kind} onChange={(e) => setKind(e.target.value as EpisodeKind)}>
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {episodeName(k, lang)}
                  </option>
                ))}
              </select>
            </label>
            <SpanFields value={span} onChange={setSpan} lang={lang} />
            {noteField}
          </div>
          {actions()}
        </form>
      )}
      <MoodChart
        points={points}
        episodes={episodes}
        medications={data.medications.filter((m) => m.patientId === person.id)}
        from={from}
        to={now}
        lang={lang}
      />
      <details>
        <summary>
          {t('Registros de humor e sono', 'Mood and sleep records')} ({points.length})
        </summary>
        <div className="care-scroll">
          <ul className="care-list">
            {[...points].reverse().map((p) => {
              const e = byId.get(p.id)!
              const when = new Date(p.time).toLocaleString(lang, {
                dateStyle: 'short',
                timeStyle: 'short',
              })
              return (
                <li key={p.id}>
                  <span>
                    {when} · {moodText(e, lang)}
                    <small>
                      {e.recordedBy
                        ? t('Registro do profissional', 'Recorded by clinician')
                        : t('Autorrelato', 'Self-report')}
                      {e.note ? ' · ' + e.note : ''}
                    </small>
                  </span>
                  {e.recordedBy && (
                    <Buttons
                      what={t('humor de ', 'mood of ') + when}
                      lang={lang}
                      onEdit={() => openMood(e)}
                      onDelete={() => {
                        update({ entries: data.entries.filter((x) => x.id !== e.id) })
                        setForm('')
                      }}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </details>
      <details>
        <summary>
          {t('Episódios', 'Episodes')} ({episodes.length})
        </summary>
        <ul className="care-list">
          {[...episodes]
            .sort((a, b) => b.start.localeCompare(a.start))
            .map((e) => (
              <li key={e.id}>
                <span>
                  {episodeName(e.kind, lang)}
                  <small>
                    {spanText(e, lang)}
                    {e.note ? ' · ' + e.note : ''}
                  </small>
                </span>
                <Buttons
                  what={
                    t('episódio ', 'episode ') +
                    episodeName(e.kind, lang) +
                    ' ' +
                    showDay(e.start, lang)
                  }
                  lang={lang}
                  onEdit={() => openEpisode(e)}
                  onDelete={() => {
                    update({ episodes: data.episodes.filter((x) => x.id !== e.id) })
                    setForm('')
                  }}
                />
              </li>
            ))}
        </ul>
      </details>
    </div>
  )
}

export const moodText = (e: Entry, lang: Props['lang']) =>
  [
    e.polarity !== undefined && signed(e.polarity, lang),
    e.sleepHours !== undefined &&
      (lang === 'en-US' ? 'sleep ' : 'sono ') + hours(e.sleepHours, lang),
  ]
    .filter(Boolean)
    .join(', ')

export function MedicationPanel({ data, person, update, lang }: Panel) {
  const t = words(lang)
  const fresh = () => ({ name: '', dose: '', note: '', start: toDay(Date.now()), end: '' })
  const [form, setForm] = useState<ReturnType<typeof fresh>>()
  const [editing, setEditing] = useState('')
  const today = toDay(Date.now())
  const all = data.medications
    .filter((m) => m.patientId === person.id)
    .sort((a, b) => b.start.localeCompare(a.start))
  const put = (m: Medication) =>
    update({ medications: [...data.medications.filter((x) => x.id !== m.id), m] })
  function save(ev: FormEvent) {
    ev.preventDefault()
    if (!form?.name.trim() || !form.start || (form.end && form.end < form.start)) return
    put({
      id: editing || uid(),
      patientId: person.id,
      name: form.name.trim(),
      dose: form.dose.trim(),
      start: form.start,
      end: form.end || undefined,
      note: form.note.trim() || undefined,
    })
    setForm(undefined)
  }
  const list = (title: string, items: Medication[], none: string) => (
    <section>
      <h3>{title}</h3>
      {items.length ? (
        <ul className="care-list">
          {items.map((m) => (
            <li key={m.id}>
              <span>
                <strong>{m.name}</strong> {m.dose}
                <small>
                  {spanText(m, lang)}
                  {m.note ? ' · ' + m.note : ''}
                </small>
              </span>
              {!m.end && m.start <= today && (
                <button
                  type="button"
                  className="clinical-outline"
                  aria-label={t('Encerrar hoje ', 'End today ') + m.name}
                  onClick={() => put({ ...m, end: today })}
                >
                  {t('Encerrar hoje', 'End today')}
                </button>
              )}
              <Buttons
                what={m.name}
                lang={lang}
                onEdit={() => {
                  setEditing(m.id)
                  setForm({
                    name: m.name,
                    dose: m.dose,
                    note: m.note ?? '',
                    start: m.start,
                    end: m.end ?? '',
                  })
                }}
                onDelete={() => {
                  update({ medications: data.medications.filter((x) => x.id !== m.id) })
                  setForm(undefined)
                }}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p>{none}</p>
      )}
    </section>
  )
  return (
    <div className="clinical-card">
      <div className="clinical-row">
        <h2>
          <Pill size={20} />
          {t('Medicamentos', 'Medications')}
        </h2>
        <button
          onClick={() => {
            setEditing('')
            setForm(fresh())
          }}
        >
          {t('Adicionar medicamento', 'Add medication')}
        </button>
      </div>
      <p>
        {t(
          'Registro do que foi informado. O aplicativo não prescreve nem confere doses ou interações. Para mudança de dose, encerre o registro e crie outro.',
          'A record of what was reported. The app does not prescribe or check doses or interactions. For a dose change, end the record and add a new one.',
        )}
      </p>
      {form && (
        <form className="care-form" onSubmit={save}>
          <div className="care-fields">
            <label>
              {t('Nome do medicamento', 'Medication name')}
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              {t('Dose e posologia', 'Dose and schedule')}
              <input
                value={form.dose}
                onChange={(e) => setForm({ ...form, dose: e.target.value })}
              />
            </label>
            <SpanFields value={form} onChange={(v) => setForm({ ...form, ...v })} lang={lang} />
            <label>
              {t('Observação opcional', 'Optional note')}
              <input
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
            </label>
          </div>
          <div className="clinical-controls">
            <button>{t('Salvar', 'Save')}</button>
            <button type="button" className="clinical-outline" onClick={() => setForm(undefined)}>
              {t('Cancelar', 'Cancel')}
            </button>
          </div>
        </form>
      )}
      {list(
        t('Em uso', 'Current'),
        all.filter((m) => active(m, today)),
        t('Nenhum medicamento em uso registrado.', 'No current medication recorded.'),
      )}
      {all.some((m) => !active(m, today)) &&
        list(
          t('Encerrados', 'Ended'),
          all.filter((m) => !active(m, today)),
          '',
        )}
    </div>
  )
}

export function FormulationPanel({ data, person, update, lang }: Panel) {
  const t = words(lang)
  const current = data.formulations.find((f) => f.patientId === person.id)
  const set = (key: FormulationField, value: string) => {
    const base = current ?? {
      id: uid(),
      patientId: person.id,
      updatedAt: '',
      presenting: '',
      predisposing: '',
      precipitating: '',
      perpetuating: '',
      protective: '',
      plan: '',
    }
    const next = { ...base, [key]: value, updatedAt: new Date().toISOString() }
    update({ formulations: [...data.formulations.filter((f) => f.id !== next.id), next] })
  }
  return (
    <div className="clinical-card">
      <h2>{t('Formulação de caso', 'Case formulation')}</h2>
      <p>
        {t(
          'Modelo dos 5 Ps (Macneil et al., 2012). São hipóteses de trabalho. O texto é salvo neste dispositivo enquanto você digita.',
          'The 5 Ps model (Macneil et al., 2012). These are working hypotheses. Text is saved on this device as you type.',
        )}
      </p>
      {formulationFields(lang).map(([key, label, hint]) => (
        <label key={key}>
          {label}
          <small>{hint}</small>
          <textarea
            aria-label={label}
            value={current?.[key] ?? ''}
            onChange={(e) => set(key, e.target.value)}
          />
        </label>
      ))}
      {current && (
        <small>
          {t('Atualizada em ', 'Updated ')}
          {new Date(current.updatedAt).toLocaleString(lang)}
        </small>
      )}
    </div>
  )
}

export function AssistantPanel({
  data,
  person,
  scores,
  lang,
}: Omit<Panel, 'update'> & { scores: BriefScore[] }) {
  const t = words(lang)
  const [months, setMonths] = useState(12)
  const [question, setQuestion] = useState('')
  const [withFormulation, setWithFormulation] = useState(false)
  const [copied, setCopied] = useState('')
  const now = Date.now(),
    from = rangeStart(months, now)
  const own = <T extends { patientId: string }>(list: T[]) =>
    list.filter((x) => x.patientId === person.id)
  const brief = buildBrief(
    {
      points: moodPoints(own(data.entries), from, now),
      episodes: own(data.episodes).filter((e) => clip(e, from, now)),
      medications: own(data.medications),
      scores,
      formulation: withFormulation ? own(data.formulations)[0] : undefined,
      question,
    },
    from,
    now,
    lang,
  )
  return (
    <div className="clinical-card">
      <h2>{t('Apoio de IA', 'AI support')}</h2>
      <p className="clinical-alert">
        {t(
          'Este aplicativo não se conecta a nenhuma IA e não envia nada. Ele prepara um texto para você revisar e colar no serviço que escolher. Ao colar, os dados saem do dispositivo. Verifique a autorização do paciente, a LGPD e as regras do serviço. Confira toda resposta: modelos erram e inventam referências.',
          'This app does not connect to any AI and sends nothing. It prepares text for you to review and paste into the service you choose. Pasting takes the data off this device. Check patient consent, privacy law and the service terms. Verify every answer: models make mistakes and invent references.',
        )}
      </p>
      <RangePicker value={months} onChange={setMonths} lang={lang} />
      <label>
        {t('Pergunta', 'Question')}
        <textarea value={question} onChange={(e) => setQuestion(e.target.value)} />
      </label>
      <label className="clinical-check">
        <input
          type="checkbox"
          checked={withFormulation}
          onChange={(e) => setWithFormulation(e.target.checked)}
        />
        {t(
          'Incluir formulação (texto livre, pode identificar a pessoa)',
          'Include formulation (free text, may identify the person)',
        )}
      </label>
      <label>
        {t('Texto preparado', 'Prepared text')}
        <textarea
          className="care-brief"
          readOnly
          value={brief}
          onFocus={(e) => e.currentTarget.select()}
        />
      </label>
      <p>
        {t(
          'Nome, demanda, tags, diário, recados e observações ficam de fora. Datas viram dias relativos. Isso reduz, mas não elimina, o risco de identificação.',
          'Name, concern, tags, diary, messages and notes are left out. Dates become relative days. This lowers but does not remove the risk of identification.',
        )}
      </p>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(brief)
            setCopied(brief)
          } catch {
            alert(t('Selecione o texto e copie manualmente.', 'Select the text and copy it.'))
          }
        }}
      >
        <Copy size={16} />
        {copied === brief ? t('Copiado', 'Copied') : t('Copiar texto', 'Copy text')}
      </button>
    </div>
  )
}
