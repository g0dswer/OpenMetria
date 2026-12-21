import type { Instrument } from './engine'
export type Entry = {
  id: string
  patientId: string
  timestamp: string
  kind: 'mood' | 'rpd' | 'dbt'
  emotions: { name: string; intensity: number }[]
  moodScore?: number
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
export type Group = { id: string; name: string; instrumentId: string; anonymous: boolean }
export type Data = {
  patients: Person[]
  entries: Entry[]
  assignments: Assignment[]
  responses: Answer[]
  goals: Goal[]
  groups: Group[]
  custom: Instrument[]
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
