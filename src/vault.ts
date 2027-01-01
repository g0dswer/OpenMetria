import Dexie from 'dexie'
import { Capacitor } from '@capacitor/core'
import { z } from 'zod'
import { validate, score, type Instrument } from './engine'
import type { Data, Packet } from './types'
import { validDay } from './course'
import LZ from 'lz-string'
const text = z.string(),
  id = text.min(1).max(150),
  date = text.refine((d) => Number.isFinite(Date.parse(d))),
  bool = z.boolean(),
  num = z.number(),
  level = num.int().min(-2).max(2)
const instrument = z.custom<Instrument>(validate)
const base = { id, patientId: id }
const entry = z.object({
  ...base,
  timestamp: date,
  kind: z.enum(['mood', 'rpd', 'dbt']),
  emotions: z.array(z.object({ name: text, intensity: num.min(0).max(100) })),
  moodScore: num.optional(),
  polarity: num.min(-5).max(5).optional(),
  sleepHours: num.min(0).max(24).optional(),
  recordedBy: z.literal('clinician').optional(),
  note: text.optional(),
  situation: text.optional(),
  automaticThoughts: text.optional(),
  isStrongThought: bool.optional(),
  cognitiveDistortions: text.array().optional(),
  actions: text.optional(),
  alternativeThought: text.optional(),
  postIntensity: num.optional(),
  impulse: text.optional(),
  trigger: text.optional(),
  intensity: num.optional(),
  skillsUsed: text.array().optional(),
  outcome: text.optional(),
  updatedAt: date.optional(),
  isRetroactive: bool.optional(),
  emojiId: text.optional(),
})
const assignment = z.object({
  ...base,
  instrument,
  respondentType: z.enum(['patient', 'informant']),
  showChartToPatient: bool,
  dueDate: date.optional(),
  recurring: bool.optional(),
  groupId: id.optional(),
  anonymous: bool.optional(),
})
const response = z.object({
  ...base,
  assignmentId: id,
  submittedAt: date,
  answers: z.array(z.union([text, num])),
  patientNote: text,
  isDraft: bool,
  participant: text.optional(),
})
const goal = z.object({
  ...base,
  title: text,
  levels: text.array().length(5),
  baselineLevel: level,
  weight: num.positive(),
  evaluations: z.array(z.object({ timestamp: date, level })),
})
const day = text.regex(/^\d{4}-\d{2}-\d{2}$/).refine(validDay)
const span = { start: day, end: day.optional(), note: text.optional() }
const ordered = (x: { start: string; end?: string }) => !x.end || x.end >= x.start
const episode = z
  .object({ ...base, ...span, kind: z.enum(['depressive', 'hypomanic', 'manic', 'mixed']) })
  .refine(ordered)
const medication = z.object({ ...base, ...span, name: text.min(1), dose: text }).refine(ordered)
const formulation = z.object({
  ...base,
  updatedAt: date,
  presenting: text,
  predisposing: text,
  precipitating: text,
  perpetuating: text,
  protective: text,
  plan: text,
})
const payload = z.object({
  kind: z.enum(['assign', 'return']),
  assignments: assignment.array().optional(),
  entries: entry.array().optional(),
  responses: response.array().optional(),
  goals: goal.array().optional(),
})
const dataset = z.object({
  patients: z.array(
    z.object({ id, name: text, demand: text, tags: text.array(), active: bool, createdAt: date }),
  ),
  entries: entry.array(),
  assignments: assignment.array(),
  responses: response.array(),
  goals: goal.array(),
  groups: z.array(z.object({ id, name: text, instrumentId: id, anonymous: bool })),
  custom: instrument.array(),
  // Vaults and backups written before these collections existed must still open.
  episodes: episode.array().default([]),
  medications: medication.array().default([]),
  formulations: formulation.array().default([]),
  rho: num.min(0).max(1),
})
export const schema = z.object({
  version: z.literal(1),
  mode: z.enum(['patient', 'clinician']),
  lang: z.enum(['pt-BR', 'en-US']),
  country: text,
  support: text.regex(/^[+0-9]{1,16}$/),
  emergency: text.regex(/^[+0-9]{1,16}$/),
  patient: dataset,
  clinician: dataset,
  theme: z.enum(['light', 'dark']),
})
export type State = z.infer<typeof schema>
export function empty(): Data {
  return {
    patients: [],
    entries: [],
    assignments: [],
    responses: [],
    goals: [],
    groups: [],
    custom: [],
    episodes: [],
    medications: [],
    formulations: [],
    rho: 0.3,
  }
}
export const initial: State = {
  version: 1,
  mode: 'patient',
  lang: 'pt-BR',
  country: 'Brasil',
  support: '188',
  emergency: '192',
  patient: empty(),
  clinician: empty(),
  theme: 'light',
}
const b64 = (a: Uint8Array) => {
  let s = ''
  for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192))
  return btoa(s)
}
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
async function passwordKey(password: string, salt: string, extractable = false) {
  if (password.length < 6) throw Error('6+')
  const raw = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: bytes(salt) },
    raw,
    { name: 'AES-GCM', length: 256 },
    extractable,
    ['encrypt', 'decrypt'],
  )
  return { key, salt }
}
export function derive(password: string, salt = b64(crypto.getRandomValues(new Uint8Array(16)))) {
  return passwordKey(password, salt)
}
// Only enrollment temporarily permits export. Verify the supplied password
// against the saved ciphertext before giving the provider any key material.
export async function enrollmentSecret(raw: string, password: string) {
  const obj = JSON.parse(raw)
  if (obj.enc !== 1) throw Error()
  const candidate = await passwordKey(password, obj.salt, true)
  schema.parse((await decryptVault(obj, candidate)).value)
  const secret = new Uint8Array(await crypto.subtle.exportKey('raw', candidate.key))
  try {
    return b64(secret)
  } finally {
    secret.fill(0)
  }
}
export async function openWithSecret(raw: string, secret: string) {
  const obj = JSON.parse(raw)
  const material = bytes(secret)
  if (obj.enc !== 1 || material.length !== 32) throw Error()
  try {
    const key = await crypto.subtle.importKey('raw', material, 'AES-GCM', false, [
      'encrypt',
      'decrypt',
    ])
    return await decryptVault(obj, { key, salt: obj.salt })
  } finally {
    material.fill(0)
  }
}
export type Key = Awaited<ReturnType<typeof derive>>
export async function seal(value: unknown, secret?: Key) {
  const raw = JSON.stringify(value)
  if (!secret) return raw
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    secret.key,
    new TextEncoder().encode(raw),
  )
  return JSON.stringify({ enc: 1, salt: secret.salt, iv: b64(iv), body: b64(new Uint8Array(data)) })
}
export async function open(raw: string, password = '') {
  const obj = JSON.parse(raw)
  if (!obj.enc) return { value: obj, key: undefined }
  return decryptVault(obj, await derive(password, obj.salt))
}
async function decryptVault(obj: { iv: string; body: string }, key: Key) {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes(obj.iv) },
    key.key,
    bytes(obj.body),
  )
  return { value: JSON.parse(new TextDecoder().decode(plain)), key }
}
export function encode(raw: string) {
  return '#data=' + LZ.compressToEncodedURIComponent(raw)
}
export function decode(input: string) {
  const s = input.trim()
  if (s.startsWith('{')) return s
  const hash = s.split('#data=')[1]
  if (!hash || hash.length > 200000) throw Error()
  return LZ.decompressFromEncodedURIComponent(hash)
}
export function merge(d: Data, incoming: Packet, target = ''): Data {
  const p = payload.parse(incoming)
  const next = structuredClone(d)
  const add = <T extends { id: string }>(arr: T[], value: T) => {
    if (!arr.some((i) => i.id === value.id)) arr.unshift(value)
  }
  if (p.kind === 'assign') {
    if (!p.assignments?.length && !p.goals?.length) throw Error()
    for (const a of p.assignments ?? []) add(next.assignments, a)
    for (const g of p.goals ?? []) add(next.goals, g)
  } else {
    if (!p.responses?.length && !p.entries?.length && !p.goals?.length) throw Error()
    const manual = () => {
      if (!next.patients.some((x) => x.id === target)) throw Error()
      return target
    }
    for (const r of p.responses ?? []) {
      if (r.isDraft) throw Error()
      let a = next.assignments.find((x) => x.id === r.assignmentId)
      if (!a) {
        const source = p.assignments?.find((x) => x.id === r.assignmentId && x.patientId === 'self')
        if (!source) throw Error()
        a = { ...source, patientId: manual(), respondentType: 'patient', groupId: undefined }
        add(next.assignments, a)
      }
      score(a.instrument, r.answers)
      add(next.responses, {
        ...r,
        patientId: a.patientId,
        participant: a.anonymous ? undefined : r.participant,
      })
    }
    for (const e of p.entries ?? []) {
      // Authorship is local. A received diary is always the patient's own record.
      add(next.entries, { ...e, patientId: manual(), recordedBy: undefined })
    }
    for (const g of p.goals ?? []) {
      const existing = next.goals.find((x) => x.id === g.id)
      if (!existing) throw Error()
      for (const ev of g.evaluations)
        if (!existing.evaluations.some((x) => x.timestamp === ev.timestamp))
          existing.evaluations.push(ev)
      existing.evaluations.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
    }
  }
  return next
}
async function storage() {
  if (Capacitor.isNativePlatform()) {
    const { SQLiteConnection, CapacitorSQLite } = await import('@capacitor-community/sqlite')
    const sqlite = new SQLiteConnection(CapacitorSQLite)
    // Reloading the locked web view drops the JS connection map, but the native
    // SQLite instance can still own the previous handle.
    await sqlite.checkConnectionsConsistency()
    const sql = await sqlite.createConnection('humantrack', false, 'no-encryption', 1, false)
    await sql.open()
    await sql.execute(
      'CREATE TABLE IF NOT EXISTS vault (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)',
    )
    return {
      read: async (): Promise<string | undefined> =>
        (await sql.query('SELECT payload FROM vault WHERE id=1')).values?.[0]?.payload,
      write: async (s: string) => {
        await sql.run('INSERT OR REPLACE INTO vault VALUES (1,?)', [s])
      },
      erase: async () => {
        await sql.execute('DELETE FROM vault')
      },
    }
  }
  const db = new Dexie('human-track-v1')
  db.version(1).stores({ vault: '' })
  const table = db.table<string, number>('vault')
  return {
    read: () => table.get(1),
    write: async (s: string) => {
      await table.put(s, 1)
    },
    erase: () => table.clear(),
  }
}
let connection: ReturnType<typeof storage> | undefined
export const store = () => (connection ??= storage())
