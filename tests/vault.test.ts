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
