import 'fake-indexeddb/auto'
import { test, expect } from 'vitest'
import { derive, open, seal, store, initial, schema, encode, decode } from '../src/vault'
test('encrypted persistence and backup', async () => {
  const db = await store()
  const encrypted = await seal(initial, await derive('safe-password'))
  await db.write(encrypted)
  const saved = (await db.read())!
  expect(saved).not.toContain('clinician')
  await expect(open(saved, 'wrong-password')).rejects.toThrow()
  expect(schema.parse((await open(decode(encode(saved)), 'safe-password')).value)).toEqual(initial)
  await db.erase()
  expect(await db.read()).toBeUndefined()
})

test('biometric enrollment requires the current password and keys cannot cross vault rotations', async () => {
  const { enrollmentSecret, openWithSecret } = await import('../src/vault')
  const saved = await seal(initial, await derive('unique-local-password'))
  await expect(enrollmentSecret(saved, 'wrong-password')).rejects.toThrow()
  await expect(enrollmentSecret(JSON.stringify(initial), 'unique-local-password')).rejects.toThrow()
  const secret = await enrollmentSecret(saved, 'unique-local-password')
  const opened = await openWithSecret(saved, secret)
  expect(opened.value).toEqual(initial)
  expect(opened.key.key.extractable).toBe(false)
  const updated = await seal({ ...initial, theme: 'dark' }, opened.key)
  expect((await open(updated, 'unique-local-password')).value.theme).toBe('dark')
  await expect(
    openWithSecret(await seal(initial, await derive('changed-password')), secret),
  ).rejects.toThrow()
})
