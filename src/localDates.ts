const emotionTranslations: Record<string, string> = {
  Alegria: 'Joy',
  Tristeza: 'Sadness',
  Raiva: 'Anger',
  Medo: 'Fear',
  Desgosto: 'Disgust',
  Surpresa: 'Surprise',
  Ansiedade: 'Anxiety',
  Vergonha: 'Shame',
  Culpa: 'Guilt',
  Alívio: 'Relief',
  Calma: 'Calm',
  Esperança: 'Hope',
  Frustração: 'Frustration',
  Solidão: 'Loneliness',
  Gratidão: 'Gratitude',
  Inveja: 'Envy',
  Orgulho: 'Pride',
  Preocupação: 'Worry',
}

export function localDay(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function parseLocalDay(day: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) return undefined
  const [, year, month, date] = match
  const value = new Date(Number(year), Number(month) - 1, Number(date))
  return localDay(value) === day ? value : undefined
}

export function localDayFromTimestamp(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : localDay(date)
}

export function formatLocalDate(value: string | Date, locale: string) {
  const date = value instanceof Date ? value : (parseLocalDay(value) ?? new Date(value))
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString(locale)
}

export function isOverdueDate(dueDate: string | undefined, now = new Date()) {
  if (!dueDate) return false
  const date = parseLocalDay(dueDate)
  return !!date && localDay(date) < localDay(now)
}

export function localizeEmotion(name: string, locale: string) {
  return locale === 'en-US' ? (emotionTranslations[name] ?? name) : name
}
