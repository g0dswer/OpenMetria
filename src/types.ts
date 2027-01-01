import type { Instrument } from './engine'
export type Entry = {
  id: string
  patientId: string
  timestamp: string
  kind: 'mood' | 'rpd' | 'dbt'
  emotions: { name: string; intensity: number }[]
  /** Five-face diary scale, 0 to 4. */
  moodScore?: number
  /** Mood oscillation, -5 (depression) to +5 (elation). Not convertible to moodScore. */
  polarity?: number
  sleepHours?: number
  recordedBy?: 'clinician'
  note?: string
  situation?: string
  automaticThoughts?: string
  isStrongThought?: boolean
  cognitiveDistortions?: string[]
  actions?: string
  alternativeThought?: string
  postIntensity?: number
  impulse?: string
  trigger?: string
  intensity?: number
  skillsUsed?: string[]
  outcome?: string
  updatedAt?: string
  isRetroactive?: boolean
  emojiId?: string
}
export type Person = {
  id: string
  name: string
  demand: string
  tags: string[]
  active: boolean
  createdAt: string
}
export type Assignment = {
  id: string
  patientId: string
  instrument: Instrument
  respondentType: 'patient' | 'informant'
  showChartToPatient: boolean
  dueDate?: string
  recurring?: boolean
  groupId?: string
  anonymous?: boolean
}
export type Answer = {
  id: string
  assignmentId: string
  patientId: string
  submittedAt: string
  answers: (number | string)[]
  patientNote: string
  isDraft: boolean
  participant?: string
}
export type Goal = {
  id: string
  patientId: string
  title: string
  levels: string[]
  baselineLevel: number
  weight: number
  evaluations: { timestamp: string; level: number }[]
}
export type EpisodeKind = 'depressive' | 'hypomanic' | 'manic' | 'mixed'
/** Calendar days are stored as YYYY-MM-DD in local time. */
export type Episode = {
  id: string
  patientId: string
  kind: EpisodeKind
  start: string
  end?: string
  note?: string
}
export type Medication = {
  id: string
  patientId: string
  name: string
  dose: string
  start: string
  end?: string
  note?: string
}
export type Formulation = {
  id: string
  patientId: string
  updatedAt: string
  presenting: string
  predisposing: string
  precipitating: string
  perpetuating: string
  protective: string
  plan: string
}
export type Group = { id: string; name: string; instrumentId: string; anonymous: boolean }
export type Data = {
  patients: Person[]
  entries: Entry[]
  assignments: Assignment[]
  responses: Answer[]
  goals: Goal[]
  groups: Group[]
  custom: Instrument[]
  episodes: Episode[]
  medications: Medication[]
  formulations: Formulation[]
  rho: number
}
export type Packet = {
  kind: 'assign' | 'return'
  assignments?: Assignment[]
  entries?: Entry[]
  responses?: Answer[]
  goals?: Goal[]
}
export type Props = {
  data: Data
  update: (patch: Partial<Data>) => void
  share: (p: Packet) => void
  profile: () => void
  receive: () => void
  lang: 'pt-BR' | 'en-US'
}
