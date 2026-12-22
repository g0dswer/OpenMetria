import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { webUnlock } from '../src/webUnlock'

let stored: Map<string, string>
let prf: boolean
let cancelled: boolean
let calls: { method: string; options: CredentialRequestOptions | CredentialCreationOptions }[]
const id = new Uint8Array([1, 3, 5, 7])
const prfKey = new Uint8Array(32).fill(42).buffer
beforeEach(() => {
  stored = new Map()
  prf = true
  cancelled = false
  calls = []
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  })
  vi.stubGlobal('PublicKeyCredential', {
    isUserVerifyingPlatformAuthenticatorAvailable: async () => true,
  })
  const credential = () => ({
    type: 'public-key',
    rawId: id.buffer,
    getClientExtensionResults: () => ({
      prf: prf ? { enabled: true, results: { first: prfKey } } : { enabled: false },
    }),
  })
  vi.stubGlobal('navigator', {
    credentials: {
      create: async (options: CredentialCreationOptions) => {
        calls.push({ method: 'create', options })
        return credential()
      },
      get: async (options: CredentialRequestOptions) => {
        calls.push({ method: 'get', options })
        if (cancelled) throw Error('Cancelled')
        return credential()
      },
    },
  })
})
afterEach(() => vi.unstubAllGlobals())

test('wraps the secret with PRF, requires user verification and removes the record', async () => {
  expect(await webUnlock.status()).toEqual({ available: true, enabled: false })
  await webUnlock.enable({ secret: 'private-derived-key', reason: 'Unlock' })
  expect([...stored.values()].join()).not.toContain('private-derived-key')
  expect(await webUnlock.status()).toEqual({ available: true, enabled: true })
  expect(await webUnlock.unlock({ reason: 'Unlock' })).toEqual({ secret: 'private-derived-key' })
  const create = calls[0].options as CredentialCreationOptions
  expect(create.publicKey?.authenticatorSelection).toMatchObject({
    authenticatorAttachment: 'platform',
    userVerification: 'required',
  })
  for (const call of calls.slice(1)) {
    expect((call.options as CredentialRequestOptions).publicKey?.userVerification).toBe('required')
  }
  await webUnlock.disable()
  expect(stored.size).toBe(0)
  await expect(webUnlock.unlock({ reason: '' })).rejects.toThrow()
})

test('fails closed when PRF is unavailable or verification is cancelled', async () => {
  prf = false
  await expect(webUnlock.enable({ secret: 'secret', reason: '' })).rejects.toThrow()
  expect(stored.size).toBe(0)
  prf = true
  cancelled = true
  await expect(webUnlock.enable({ secret: 'secret', reason: '' })).rejects.toThrow()
  expect(stored.size).toBe(0)
})

test('rejects modified ciphertext', async () => {
  await webUnlock.enable({ secret: 'secret', reason: '' })
  for (const [key, value] of stored) {
    const record = JSON.parse(value)
    record.body = btoa('invalid ciphertext')
    stored.set(key, JSON.stringify(record))
  }
  await expect(webUnlock.unlock({ reason: '' })).rejects.toThrow()
})
