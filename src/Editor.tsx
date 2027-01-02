import { useState } from 'react'
import { type Instrument, type Item, validate } from './engine'
import { saveFile } from './files'

type Props = { onSave: (i: Instrument) => void; lang?: 'pt-BR' | 'en-US' }
export default function Editor({ onSave, lang = 'pt-BR' }: Props) {
  const t = (pt: string, en: string) => (lang === 'pt-BR' ? pt : en)
  const [draft, setDraft] = useState<Instrument>({
    id: 'custom-' + crypto.randomUUID(),
    name: '',
    version: 1,
    lang,
    items: [{ text: '', type: 'choice', options: ['0', '1', '2', '3'] }],
  })
  const [error, setError] = useState('')
  const updateItem = (n: number, patch: Partial<Item>) =>
    setDraft((d) => ({ ...d, items: d.items.map((it, j) => (j === n ? { ...it, ...patch } : it)) }))
  function changeType(n: number, type: Item['type']) {
    setDraft((d) => ({
      ...d,
      reverse: (d.reverse ?? []).filter((x) => x !== n),
      items: d.items.map((it, j) =>
        j !== n
          ? it
          : {
              text: it.text,
              type,
              ...(type === 'choice'
                ? { options: ['0', '1', '2', '3'] }
                : type === 'slider'
                  ? { max: 100 }
                  : {}),
            },
      ),
    }))
  }
  function remove(n: number) {
    // Clear index based rules when items are removed to avoid silently changing scoring.
    setDraft((d) => ({
      ...d,
      items: d.items.filter((_, j) => j !== n),
      reverse: (d.reverse ?? []).filter((x) => x !== n).map((x) => (x > n ? x - 1 : x)),
      subscales: {},
      subscaleCutoffs: {},
      riskItems: [],
    }))
  }
  function save() {
    if (!validate(draft)) {
      setError(t('Confira os campos e as regras.', 'Check fields and rules.'))
      return
    }
    onSave(draft)
    setError('')
  }
  async function download() {
    try {
      await saveFile(
        new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' }),
        draft.id + '.json',
      )
      setError('')
    } catch {
      setError(t('Não foi possível exportar o JSON.', 'Could not export the JSON.'))
    }
  }
  async function load(file?: File) {
    if (!file) return
    try {
      const d: unknown = JSON.parse(await file.text())
      if (!validate(d)) throw Error()
      setDraft(d as Instrument)
      setError('')
    } catch {
      setError(t('JSON inválido.', 'Invalid JSON.'))
    }
  }
  return (
    <section className="instrument-editor">
      <h2>{t('Criador de instrumentos', 'Instrument builder')}</h2>
      <label>
        {t('Nome', 'Name')}{' '}
        <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </label>
      <label>
        {t('Referência', 'Reference')}{' '}
        <input
          value={draft.reference ?? ''}
          onChange={(e) => setDraft({ ...draft, reference: e.target.value })}
        />
      </label>
      <label>
        {t('Licença', 'License')}{' '}
        <input
          value={draft.license ?? ''}
          onChange={(e) => setDraft({ ...draft, license: e.target.value })}
        />
      </label>
      <label>
        {t('Instruções', 'Instructions')}{' '}
        <textarea
          value={draft.instructions ?? ''}
          onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
        />
      </label>
      {draft.items.map((it, n) => (
        <fieldset key={n}>
          <legend>
            {t('Item', 'Item')} {n + 1}
          </legend>
          <input
            aria-label={t('Texto do item', 'Item text')}
            value={it.text}
            onChange={(e) => updateItem(n, { text: e.target.value })}
          />
          <select value={it.type} onChange={(e) => changeType(n, e.target.value as Item['type'])}>
            <option value="choice">{t('Múltipla escolha', 'Multiple choice')}</option>
            <option value="slider">Slider</option>
            <option value="text">{t('Texto', 'Text')}</option>
          </select>
          {it.type === 'choice' && (
            <label>
              {t('Opções, uma por linha', 'Options, one per line')}
              <textarea
                value={it.options?.join('\n') ?? ''}
                onChange={(e) =>
                  updateItem(n, { options: e.target.value.split('\n'), values: undefined })
                }
              />
            </label>
          )}
          {it.type === 'slider' && (
            <label>
              {t('Valor máximo', 'Maximum')}
              <input
                type="number"
                min={1}
                max={100}
                value={it.max ?? 100}
                onChange={(e) => updateItem(n, { max: Number(e.target.value) })}
              />
            </label>
          )}
          {it.type !== 'text' && (
            <label>
              <input
                type="checkbox"
                checked={(draft.reverse ?? []).includes(n)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    reverse: e.target.checked
                      ? [...(draft.reverse ?? []), n]
                      : (draft.reverse ?? []).filter((x) => x !== n),
                  })
                }
              />
              {t('Pontuação invertida', 'Reverse scoring')}
            </label>
          )}
          <button type="button" disabled={draft.items.length === 1} onClick={() => remove(n)}>
            {t('Remover', 'Remove')}
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() =>
          setDraft({
            ...draft,
            items: [...draft.items, { text: '', type: 'choice', options: ['0', '1', '2', '3'] }],
          })
        }
      >
        {t('Adicionar item', 'Add item')}
      </button>
      <label>
        {t('Agregação', 'Aggregation')}{' '}
        <select
          value={draft.aggregation ?? 'sum'}
          onChange={(e) => setDraft({ ...draft, aggregation: e.target.value as 'sum' | 'mean' })}
        >
          <option value="sum">{t('Soma', 'Sum')}</option>
          <option value="mean">{t('Média', 'Mean')}</option>
        </select>
      </label>
      <fieldset>
        <legend>{t('Faixas de corte', 'Cutoffs')}</legend>
        {(draft.cutoffs ?? []).map((c, n) => (
          <div key={n}>
            <input
              aria-label="Minimum"
              type="number"
              value={c.min}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  cutoffs: draft.cutoffs!.map((x, j) =>
                    j === n ? { ...x, min: Number(e.target.value) } : x,
                  ),
                })
              }
            />
            <input
              aria-label="Label"
              value={c.label}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  cutoffs: draft.cutoffs!.map((x, j) =>
                    j === n ? { ...x, label: e.target.value } : x,
                  ),
                })
              }
            />
            <button
              type="button"
              onClick={() =>
                setDraft({ ...draft, cutoffs: draft.cutoffs!.filter((_, j) => j !== n) })
              }
            >
              ×
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setDraft({ ...draft, cutoffs: [...(draft.cutoffs ?? []), { min: 0, label: '' }] })
          }
        >
          {t('Adicionar faixa', 'Add cutoff')}
        </button>
      </fieldset>
      <details>
        <summary>{t('Subescalas e alertas', 'Subscales and alerts')}</summary>
        {Object.entries(draft.subscales ?? {}).map(([name, indices], n) => (
          <fieldset key={n}>
            <legend>{name}</legend>
            {draft.items.map(
              (it, j) =>
                it.type !== 'text' && (
                  <label key={j}>
                    <input
                      type="checkbox"
                      checked={indices.includes(j)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          subscales: {
                            ...draft.subscales,
                            [name]: e.target.checked
                              ? [...indices, j]
                              : indices.filter((x) => x !== j),
                          },
                        })
                      }
                    />
                    {j + 1}. {it.text}
                  </label>
                ),
            )}
            <button
              type="button"
              onClick={() => {
                const subscales = { ...draft.subscales }
                delete subscales[name]
                setDraft({ ...draft, subscales, subscaleCutoffs: {} })
              }}
            >
              {t('Remover subescala', 'Remove subscale')}
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          onClick={() => {
            const existing = draft.subscales ?? {}
            let n = 1
            while ('Subescala ' + n in existing) n++
            setDraft({ ...draft, subscales: { ...existing, ['Subescala ' + n]: [] } })
          }}
        >
          {t('Adicionar subescala', 'Add subscale')}
        </button>
        {(draft.riskItems ?? []).map((r, n) => (
          <fieldset key={n}>
            <legend>
              {t('Alerta', 'Alert')} {n + 1}
            </legend>
            <select
              value={r.index}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  riskItems: draft.riskItems!.map((x, j) =>
                    j === n ? { ...x, index: Number(e.target.value) } : x,
                  ),
                })
              }
            >
              {draft.items.map(
                (it, j) =>
                  it.type !== 'text' && (
                    <option key={j} value={j}>
                      {j + 1}. {it.text}
                    </option>
                  ),
              )}
            </select>
            <label>
              {t('Acima de', 'Above')}
              <input
                type="number"
                value={r.above}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    riskItems: draft.riskItems!.map((x, j) =>
                      j === n ? { ...x, above: Number(e.target.value) } : x,
                    ),
                  })
                }
              />
            </label>
            <label>
              {t('Mensagem', 'Message')}
              <input
                value={r.label}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    riskItems: draft.riskItems!.map((x, j) =>
                      j === n ? { ...x, label: e.target.value } : x,
                    ),
                  })
                }
              />
            </label>
            <button
              type="button"
              onClick={() =>
                setDraft({ ...draft, riskItems: draft.riskItems!.filter((_, j) => j !== n) })
              }
            >
              ×
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          onClick={() => {
            const index = draft.items.findIndex((i) => i.type !== 'text')
            if (index >= 0)
              setDraft({
                ...draft,
                riskItems: [...(draft.riskItems ?? []), { index, above: 0, label: '' }],
              })
          }}
        >
          {t('Adicionar alerta', 'Add alert')}
        </button>
        <label>
          {t('Multiplicador', 'Multiplier')}
          <input
            type="number"
            min="0.01"
            max="100"
            step="any"
            value={draft.multiplier ?? 1}
            onChange={(e) => setDraft({ ...draft, multiplier: Number(e.target.value) })}
          />
        </label>
      </details>
      <button type="button" onClick={save}>
        {t('Salvar', 'Save')}
      </button>
      <button type="button" onClick={() => void download()}>
        {t('Exportar JSON', 'Export JSON')}
      </button>
      <label>
        {t('Importar JSON', 'Import JSON')}{' '}
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => void load(e.target.files?.[0])}
        />
      </label>
      {error && <p role="status">{error}</p>}
    </section>
  )
}
