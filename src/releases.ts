import { compareVersions, validateStrict } from 'compare-versions'

export const repo = 'https://github.com/g0dswer/OpenMetria'
export const feed = 'https://api.github.com/repos/g0dswer/OpenMetria/releases?per_page=30'
export const installed = import.meta.env.VITE_MOBILE_TAG || 'v0.1.0-alpha.11'
export type MobileRelease = { tag: string; url: string; digest: string }
const valid = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.startsWith('v') &&
  v.length < 100 &&
  validateStrict(v.slice(1)) &&
  !v.includes('+')

// GitHub's "latest" endpoint omits prereleases. Only consider complete assets
// on the official repository, and never trust a URL supplied by release notes.
export function newerRelease(data: unknown, platform: string, current = installed) {
  if (!valid(current) || !Array.isArray(data) || !['android', 'ios'].includes(platform))
    throw new Error('Invalid release feed or version')
  let best: MobileRelease | undefined
  for (const release of data) {
    const tag = release?.tag_name
    if (!valid(tag) || release.draft !== false || !Array.isArray(release.assets)) continue
    if (!current.includes('-') && (release.prerelease || tag.includes('-'))) continue
    if (compareVersions(tag, best?.tag ?? current) <= 0) continue
    for (const asset of release.assets) {
      const name = asset?.name
      if (typeof name !== 'string' || asset.state !== 'uploaded' || !(asset.size > 0)) continue
      if (
        platform === 'android'
          ? name !== 'openmetria-release.apk'
          : !/^OpenMetria-[0-9.]+-\d+-unsigned\.ipa$/.test(name)
      )
        continue
      const url = repo + '/releases/download/' + tag + '/' + name
      if (
        url !== asset.browser_download_url ||
        typeof asset.digest !== 'string' ||
        !/^sha256:[0-9a-f]{64}$/.test(asset.digest)
      )
        continue
      best = { tag, url, digest: asset.digest.slice(7) }
      break
    }
  }
  return best
}
