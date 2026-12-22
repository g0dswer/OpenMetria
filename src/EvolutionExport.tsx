import { useMemo, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Download, Share2 } from 'lucide-react'
import { evolution, localDay, shift } from './evolution'
import { evolutionPDF } from './evolutionPDF'
import { savePDF } from './files'
import type { Props } from './types'

export function EvolutionExport({ data, lang }: Pick<Props, 'data' | 'lang'>) {
  const t = (pt: string, en: string) => (lang === 'pt-BR' ? pt : en)
  const today = localDay(new Date())
  const [from, setFrom] = useState(shift(today, -29)),
    [to, setTo] = useState(today)
  const [weekly, setWeekly] = useState(true)
  const [excluded, setExcluded] = useState<string[]>([])
  const [error, setError] = useState('')
  const valid =
    from.length === 10 && to.length === 10 && from <= to && to <= today && from >= '0001-01-01'
  const series = useMemo(
    () => (valid ? evolution(data, { from, to, weekly }) : []),
    [valid, data, from, to, weekly],
  )
  const selected = series.filter((s) => !excluded.includes(s.key))
  const native = Capacitor.isNativePlatform()
  const name = 'OpenMetria-' + from + '-' + to + '.pdf'
  const canShare =
    !native && navigator.canShare?.({ files: [new File([], name, { type: 'application/pdf' })] })
  async function generate(share: boolean) {
    setError('')
    try {
      const doc = evolutionPDF(selected, { from, to, weekly }, lang)
      if (share)
        await navigator.share({
          files: [new File([doc.output('blob')], name, { type: 'application/pdf' })],
        })
      else await savePDF(doc, name)
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setError(t('Não foi possível concluir a exportação.', 'Could not complete export.'))
    }
  }
  return (
    <details className="pt-report">
      <summary>{t('Exportar evolução em PDF', 'Export trends as PDF')}</summary>
      <div className="pt-chips">
        {[7, 30, 90].map((n) => (
          <button
            key={n}
            className={to === today && from === shift(today, 1 - n) ? 'active' : ''}
            onClick={() => {
              setTo(today)
              setFrom(shift(today, 1 - n))
              setWeekly(n > 7)
            }}
          >
            {n}
            {t(' dias', ' days')}
          </button>
        ))}
      </div>
      <div className="pt-report-range">
        <label>
          {t('De', 'From')}
          <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          {t('Até', 'To')}
          <input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label>
          {t('Agrupar', 'Group by')}
          <select
            value={weekly ? 'week' : 'day'}
            onChange={(e) => setWeekly(e.target.value === 'week')}
          >
            <option value="day">{t('Por dia', 'Daily')}</option>
            <option value="week">{t('Por semana', 'Weekly')}</option>
          </select>
        </label>
      </div>
      <p>
        {weekly
          ? t(
              'Última resposta de cada semana, de segunda a domingo, dentro das datas escolhidas.',
              'Last response each week, Monday to Sunday, within the selected dates.',
            )
          : t('Última resposta de cada dia.', 'Last response each day.')}
      </p>
      {!valid ? (
        <p role="alert">{t('Confira as datas de início e fim.', 'Check start and end dates.')}</p>
      ) : !series.length ? (
        <p>
          {t(
            'Nenhum questionário com gráfico liberado neste período.',
            'No available questionnaire charts in this period.',
          )}
        </p>
      ) : (
        series.map((s) => {
          const values = s.points.flatMap((p) =>
            p.value === null ? [] : [p.value.toLocaleString(lang, { maximumFractionDigits: 2 })],
          )
          return (
            <label key={s.key} className="pt-report-option">
              <input
                type="checkbox"
                checked={!excluded.includes(s.key)}
                onChange={(e) =>
                  setExcluded(
                    e.target.checked ? excluded.filter((x) => x !== s.key) : [...excluded, s.key],
                  )
                }
              />
              <span>
                <b>{s.name}</b>
                <br />
                {t('Respostas', 'Responses')} · {s.count}　{values[0]}
                {values.length > 1 ? ' → ' + values.at(-1) : ''}
              </span>
            </label>
          )
        })
      )}
      <p className="pt-muted">
        {t(
          'O PDF inclui títulos, datas e escores. Não inclui nome, recados nem respostas individuais. O arquivo fica sem senha. Confira os títulos e o destinatário antes de enviar.',
          'The PDF includes titles, dates and scores. It excludes names, notes and individual answers. The file has no password. Check titles and recipient before sending.',
        )}
      </p>
      <div className="pt-chips">
        <button disabled={!selected.length} className="pt-primary" onClick={() => generate(false)}>
          <Download size={16} />
          {native
            ? t('Salvar ou compartilhar PDF', 'Save or share PDF')
            : t('Baixar PDF', 'Download PDF')}
        </button>
        {canShare && (
          <button disabled={!selected.length} onClick={() => generate(true)}>
            <Share2 size={16} />
            {t('Compartilhar PDF', 'Share PDF')}
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
