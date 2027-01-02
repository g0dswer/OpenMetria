import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import { feed, installed, newerRelease, repo, type MobileRelease } from './releases'

const android = registerPlugin<{
  install(options: { tag: string; digest: string }): Promise<{ permission: boolean }>
}>('ReleaseInstaller')
const platform = Capacitor.getPlatform()
const pref = 'openmetria.autoCheck'
const interval = 6 * 60 * 60 * 1000

export function useUpdates(active: boolean) {
  const [auto, setAuto] = useState(
    () => Capacitor.isNativePlatform() && localStorage.getItem(pref) !== 'off',
  )
  const [release, setRelease] = useState<MobileRelease>()
  const [status, setStatus] = useState<
    'idle' | 'checking' | 'current' | 'offline' | 'downloading' | 'permission' | 'failed' | 'opened'
  >('idle')
  const [hidden, hide] = useState('')
  const running = useRef(false)
  const check = useCallback(async (manual = false) => {
    if (running.current || !Capacitor.isNativePlatform()) return
    const last = Number(localStorage.getItem('openmetria.lastCheck'))
    const age = Date.now() - last
    if (!manual && age >= 0 && age < interval) {
      // Re-evaluate cached metadata against the installed version after an upgrade.
      try {
        const cached = localStorage.getItem('openmetria.release')
        if (cached) {
          setRelease(newerRelease(JSON.parse(cached), platform))
          return
        }
      } catch {
        /* Corrupt cache, retry online. */
      }
    }
    running.current = true
    setStatus('checking')
    try {
      const response = await CapacitorHttp.get({
        url: feed,
        headers: { Accept: 'application/vnd.github+json' },
        connectTimeout: 7000,
        readTimeout: 10000,
        responseType: 'json',
        disableRedirects: true,
      })
      if (response.status !== 200) throw new Error('Unavailable')
      const next = newerRelease(response.data, platform)
      setRelease(next)
      setStatus(next ? 'idle' : 'current')
      const match = response.data.find((r: { tag_name?: string }) => r?.tag_name === next?.tag)
      const summary =
        next && match
          ? [
              {
                tag_name: next.tag,
                draft: false,
                prerelease: match.prerelease,
                assets: match.assets.filter(
                  (a: { browser_download_url?: string }) => a?.browser_download_url === next.url,
                ),
              },
            ]
          : []
      localStorage.setItem('openmetria.release', JSON.stringify(summary))
      localStorage.setItem('openmetria.lastCheck', String(Date.now()))
    } catch {
      setStatus('offline')
    } finally {
      running.current = false
    }
  }, [])
  useEffect(() => {
    if (!active || !auto) return
    const refresh = () => {
      if (!document.hidden) void check()
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [active, auto, check])
  async function install() {
    if (!release || running.current) return
    running.current = true
    setStatus('downloading')
    try {
      const result = await android.install({ tag: release.tag, digest: release.digest })
      setStatus(result.permission ? 'permission' : 'opened')
    } catch {
      setStatus('failed')
    } finally {
      running.current = false
    }
  }
  return {
    auto,
    release,
    status,
    check,
    install,
    hidden,
    hide,
    toggle(value: boolean) {
      localStorage.setItem(pref, value ? 'on' : 'off')
      setAuto(value)
    },
  }
}
type Props = { updates: ReturnType<typeof useUpdates>; en: boolean }
export function UpdateNotice({ updates: u, en, show }: Props & { show: () => void }) {
  if (!u.release || u.hidden === u.release.tag) return null
  return (
    <aside className="update-notice">
      <button onClick={show}>
        {en ? 'Update available' : 'Atualização disponível'} · {u.release.tag}
      </button>
      <button onClick={() => u.hide(u.release!.tag)}>{en ? 'Later' : 'Depois'}</button>
    </aside>
  )
}
export function UpdatePanel({ updates: u, en }: Props) {
  const t = (pt: string, english: string) => (en ? english : pt)
  const busy = u.status === 'checking' || u.status === 'downloading'
  const messages = {
    idle: '',
    checking: t('Consultando o GitHub…', 'Checking GitHub…'),
    current: t('Você já usa a versão mais recente.', 'Your app is up to date.'),
    offline: t(
      'Não foi possível consultar o GitHub. Tente novamente mais tarde.',
      'Could not reach GitHub. Try again later.',
    ),
    downloading: t('Baixando e verificando o APK…', 'Downloading and verifying APK…'),
    permission: t(
      'Autorize esta fonte no Android e toque em Atualizar novamente.',
      'Allow this source in Android, then tap Update again.',
    ),
    failed: t(
      'Não foi possível verificar ou abrir o APK. Tente novamente.',
      'Could not verify or open the APK. Try again.',
    ),
    opened: t('Confirme a instalação no Android.', 'Confirm installation in Android.'),
  }
  return (
    <section className="updates">
      <h3>
        {t('Atualizações', 'Updates')} · {installed}
      </h3>
      <label>
        <input type="checkbox" checked={u.auto} onChange={(e) => u.toggle(e.target.checked)} />
        {t('Buscar automaticamente no GitHub', 'Automatically check GitHub')}
      </label>
      <p>
        {t(
          'A consulta usa a internet e não envia seus registros.',
          'Checks use the internet and do not send your records.',
        )}
      </p>
      <button disabled={busy} onClick={() => void u.check(true)}>
        {t('Verificar agora', 'Check now')}
      </button>
      {u.release && (
        <div>
          <a href={repo + '/releases/tag/' + u.release.tag}>
            {t('Novidades', 'Release notes')} · {u.release.tag}
          </a>
          {platform === 'android' ? (
            <button disabled={busy} onClick={() => void u.install()}>
              {t('Atualizar', 'Update')}
            </button>
          ) : (
            <>
              <p>
                {t(
                  'O IPA precisa ser assinado antes da instalação. Use a mesma identidade de assinatura.',
                  'Sign the IPA before installing it. Use the same signing identity.',
                )}
              </p>
              <a href={u.release.url}>{t('Baixar IPA', 'Download IPA')}</a>
            </>
          )}
        </div>
      )}
      <p role="status">{messages[u.status]}</p>
    </section>
  )
}
