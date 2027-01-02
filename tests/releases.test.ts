import { expect, it } from 'vitest'
import { newerRelease, repo } from '../src/releases'
const apk = 'openmetria-release.apk'
const ipa = 'OpenMetria-1.0.1-25-unsigned.ipa'
const release = (tag: string, name = apk) => ({
  tag_name: tag,
  draft: false,
  prerelease: tag.includes('-'),
  assets: [
    {
      name,
      state: 'uploaded',
      size: 100,
      digest: 'sha256:' + 'a'.repeat(64),
      browser_download_url: repo + '/releases/download/' + tag + '/' + name,
    },
  ],
})
const current = 'v0.1.0-alpha.9'
it('orders numeric prereleases and selects the correct platform independently', () => {
  const data = [release('v0.1.0-alpha.11', ipa), release('v0.1.0-alpha.10'), release(current)]
  expect(newerRelease(data, 'android', current)?.tag).toBe('v0.1.0-alpha.10')
  expect(newerRelease(data, 'ios', current)?.url).toBe(data[0].assets[0].browser_download_url)
  expect(newerRelease(data, 'android', 'v0.1.0-alpha.10')).toBeUndefined()
})
it('permits a stable upgrade and keeps stable users off prereleases', () => {
  const data = [release('v0.1.0'), release('v0.2.0-beta.1')]
  expect(newerRelease(data, 'android', 'v0.0.9')?.tag).toBe('v0.1.0')
  expect(newerRelease(data.slice(0, 1), 'android', current)?.tag).toBe('v0.1.0')
  expect(newerRelease(data, 'android', 'v0.1.0')).toBeUndefined()
})
it('skips drafts, malformed assets, other repositories and unrelated tags', () => {
  const r = release('v0.1.0')
  const invalid = [
    { digest: null },
    { digest: [r.assets[0].digest] },
    { state: 'new' },
    { size: 0 },
    { browser_download_url: 'https://example.org/' + apk },
  ]
  expect(
    newerRelease(
      [
        null,
        release('ios-1.0-build.1'),
        { ...r, draft: true },
        release('v1.0.0', 'openmetria-debug.apk'),
        ...invalid.map((a) => ({ ...r, assets: [{ ...r.assets[0], ...a }] })),
      ],
      'android',
      current,
    ),
  ).toBeUndefined()
  expect(() => newerRelease({ message: 'rate limited' }, 'android', current)).toThrow()
})
