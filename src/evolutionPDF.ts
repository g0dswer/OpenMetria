import { jsPDF } from 'jspdf'
import type { Period, Series } from './evolution'
import type { Props } from './types'
export function evolutionPDF(series: Series[], period: Period, lang: Props['lang']) {
  const en = lang === 'en-US'
  const t = (pt: string, eng: string) => (en ? eng : pt)
  const format = (v: number) => v.toLocaleString(lang, { maximumFractionDigits: 2 })
  const date = (day: string, short = false) =>
    new Date(day + 'T12:00:00').toLocaleDateString(lang, {
      day: '2-digit',
      month: '2-digit',
      year: short ? undefined : 'numeric',
    })
  const d = new jsPDF({ unit: 'pt', format: 'a4' })
  const ink = '#163938',
    muted = '#506C6B',
    line = '#DAE6E4',
    teal = '#007669',
    blue = '#5352AA'
  function txt(
    s: string | number,
    x: number,
    y: number,
    size = 11,
    color = ink,
    bold = false,
    align: 'left' | 'center' | 'right' = 'left',
  ) {
    d.setFont('helvetica', bold ? 'bold' : 'normal')
      .setTextColor(color)
      .setFontSize(size)
      .text(String(s), x, y, { align })
  }
  function rect(x: number, y: number, w: number, h: number, c: string, r = 8) {
    d.setFillColor(c).roundedRect(x, y, w, h, r, r, 'F')
  }
  function rule(x: number, y: number, a: number, b: number, c = line, w = 1) {
    d.setDrawColor(c).setLineWidth(w).line(x, y, a, b)
  }
  const panels = series.flatMap((s, index) => {
    const parts = []
    for (let j = 0; j < s.points.length; j += 14) {
      const points = s.points.slice(j, j + 14)
      if (points.some((p) => p.value !== null)) parts.push({ s, points, index })
    }
    return parts
  })
  for (let k = 0; k < panels.length; k++) {
    const { s, points, index } = panels[k]
    const y = k % 2 ? 495 : 228
    const c = index % 2 ? blue : teal,
      bg = index % 2 ? '#F0EFFC' : '#E7F5EF'
    if (k % 2 === 0) {
      if (k) d.addPage()
      rect(0, 0, 595.3, 6, teal, 0)
      rect(42, 32, 23, 23, teal, 6)
      rule(47, 46, 52, 42, '#FFFFFF', 1.8)
      rule(52, 42, 56, 45, '#FFFFFF', 1.8)
      rule(56, 45, 61, 39, '#FFFFFF', 1.8)
      txt('OpenMetria', 73, 49, 16, ink, true)
      txt(
        t('USO PRIVADO', 'PRIVATE') +
          '   /   ' +
          (k / 2 + 1) +
          ' / ' +
          Math.ceil(panels.length / 2),
        553,
        47,
        10,
        teal,
        true,
        'right',
      )
      txt(t('Evolução dos questionários', 'Questionnaire trends'), 42, 102, 28, ink, true)
      txt(
        date(period.from) +
          ' - ' +
          date(period.to) +
          '    /    ' +
          (period.weekly ? t('Por semana', 'Weekly') : t('Por dia', 'Daily')),
        42,
        127,
        13,
        muted,
      )
      rect(42, 148, 511, 39, '#EFF6F4')
      txt(t('Autorrelato', 'Self-report'), 57, 172, 11, teal, true)
      txt(t('Sem nome ou recados', 'No name or notes'), 155, 172, 11, ink)
      txt(
        period.weekly
          ? t('Última resposta da semana', 'Last response per week')
          : t('Última resposta do dia', 'Last response per day'),
        537,
        172,
        11,
        ink,
        false,
        'right',
      )
      rule(42, 450, 553, 450)
      rect(42, 722, 511, 55, '#F3F6F6')
      txt(
        period.weekly
          ? t(
              'Cada data indica a segunda-feira da semana. Traços indicam semanas sem resposta.',
              'Dates show the Monday of each week. Dashes indicate weeks without responses.',
            )
          : t('Traços indicam dias sem resposta.', 'Dashes indicate days without responses.'),
        55,
        743,
        10,
        ink,
        true,
      )
      txt(
        t(
          'A variação compara o último ponto com o primeiro de todo o período selecionado.',
          'Change compares the last and first points across the selected period.',
        ),
        55,
        760,
        10,
        muted,
      )
      txt(t('Sem interpretação diagnóstica', 'No diagnostic interpretation'), 42, 803, 10, muted)
      txt('OpenMetria', 553, 803, 10, teal, true, 'right')
    }
    const vals = s.points.flatMap((p) => (p.value === null ? [] : [p.value])),
      a = vals[0],
      b = vals.at(-1)!
    const name = s.name.replace(/[\r\n\t]/g, ' ')
    d.setFont('helvetica', 'bold').setFontSize(15)
    let title = name
    while (d.getTextWidth(title) > 292) title = title.slice(0, -1)
    txt(title === name ? title : title + '...', 42, y, 15, ink, true)
    txt(
      t('Início do gráfico ', 'Chart starts ') +
        date(points[0].day) +
        '   /   ' +
        t('Escala ', 'Scale ') +
        format(s.min) +
        ' – ' +
        format(s.max),
      42,
      y + 18,
      10,
      muted,
    )
    rect(351, y - 18, 202, 47, bg)
    ;[t('Inicial', 'First'), t('Final', 'Last'), t('Variação', 'Change')].forEach((l, i) => {
      const x = 384 + i * 67
      txt(l, x, y - 3, 9, muted, false, 'center')
      txt(
        [format(a), format(b), vals.length < 2 ? '—' : (b > a ? '+' : '') + format(b - a)][i],
        x,
        y + 17,
        14,
        c,
        true,
        'center',
      )
    })
    const left = 81,
      right = 530,
      top = y + 62,
      bottom = y + 177
    const range = s.max - s.min || 1
    for (let i = 0; i <= 3; i++) {
      const yy = bottom - (i * (bottom - top)) / 3
      rule(left, yy, right, yy)
      txt(format(s.min + (range * i) / 3), left - 10, yy + 3, 9, muted, false, 'right')
    }
    let prev: [number, number] | undefined
    const coords = points.map(({ day, value }, i) => ({
      x:
        points.length === 1
          ? (left + right) / 2
          : left + (i * (right - left)) / (points.length - 1),
      yy: bottom - ((bottom - top) * ((value ?? s.min) - s.min)) / range,
      day,
      value,
    }))
    for (const { x, yy, day, value } of coords) {
      txt(date(day, true), x, bottom + 19, 8, muted, false, 'center')
      if (value === null) {
        txt('—', x, bottom - 6, 11, muted, false, 'center')
        prev = undefined
        continue
      }
      if (prev) rule(prev[0], prev[1], x, yy, c, 2.3)
      prev = [x, yy]
    }
    for (const { x, yy, value } of coords) {
      if (value === null) continue
      d.setDrawColor(c).setFillColor('#FFFFFF').setLineWidth(2.3).circle(x, yy, 4, 'FD')
      txt(format(value), x, yy - 11, 10, c, true, 'center')
    }
  }
  return d
}
