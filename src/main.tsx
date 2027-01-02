import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { webUnlock } from './webUnlock'
import { Capacitor, registerPlugin } from '@capacitor/core'
import QRCode from 'qrcode'
import {
  Settings,
  LockKeyhole,
  HeartPulse,
  Stethoscope,
  ScanLine,
  X,
  Download,
  Copy,
  Share2,
} from 'lucide-react'
import { useUpdates, UpdateNotice, UpdatePanel } from './MobileUpdates'
import Patient from './Patient'
import Clinical from './Clinical'
import {
  derive,
  enrollmentSecret,
  openWithSecret,
  seal,
  open,
  store,
  initial,
  encode,
  decode,
  merge,
  schema,
  type State,
  type Key,
} from './vault'
import type { Packet, Data } from './types'
import './app.css'
const native = Capacitor.isNativePlatform()
const device = native ? registerPlugin<typeof webUnlock>('VaultBiometry') : webUnlock
const portal = native
  ? 'https://g0dswer.github.io/OpenMetria/'
  : location.origin + location.pathname
if (!native && import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js')
const inbound = location.hash
if (inbound) history.replaceState(null, '', location.pathname)
async function file(content: string, name: string) {
  if (native) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const out = await Filesystem.writeFile({
      path: name,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    })
    try {
      await Share.share({ url: out.uri })
    } finally {
      await Filesystem.deleteFile({ path: name, directory: Directory.Cache })
    }
  } else {
    const a = document.createElement('a')
    a.download = name
    a.href = URL.createObjectURL(new Blob([content], { type: 'application/octet-stream' }))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
}
function Scanner({ onRead }: { onRead: (s: string) => void }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    let stop: (() => void) | undefined,
      done = false
    import('@zxing/browser')
      .then(async ({ BrowserQRCodeReader }) => {
        if (done) return
        const controls = await new BrowserQRCodeReader().decodeFromVideoDevice(
          undefined,
          ref.current!,
          (result) => {
            if (result && !done) onRead(result.getText())
          },
        )
        stop = () => controls.stop()
        if (done) stop()
      })
      .catch(() => alert('Câmera indisponível / Camera unavailable'))
    return () => {
      done = true
      stop?.()
    }
  }, [])
  return <video ref={ref} muted playsInline style={{ width: '100%' }} />
}
let queue = Promise.resolve()
function App() {
  const [state, set] = useState<State>(),
    [key, setKey] = useState<Key>(),
    [locked, lock] = useState(''),
    [err, error] = useState(''),
    [pass, password] = useState(''),
    [modal, show] = useState(''),
    [input, change] = useState(inbound),
    [packet, send] = useState<Packet>(),
    [raw, pack] = useState(''),
    [qr, image] = useState(''),
    [target, select] = useState(''),
    [camera, scan] = useState(false),
    [saving, busy] = useState(false)
  const updates = useUpdates(!!state && !locked)
  const [bio, setBio] = useState({ available: false, enabled: false })
  const [checking, setChecking] = useState(false)
  async function refreshBio() {
    try {
      setBio(await device.status())
    } catch {
      setBio({ available: false, enabled: false })
    }
  }
  useEffect(() => {
    void refreshBio()
    const refreshWhenActive = () => {
      if (document.visibilityState === 'visible') void refreshBio()
    }
    window.addEventListener('focus', refreshWhenActive)
    document.addEventListener('visibilitychange', refreshWhenActive)
    return () => {
      window.removeEventListener('focus', refreshWhenActive)
      document.removeEventListener('visibilitychange', refreshWhenActive)
    }
  }, [modal])
  const current = useRef<State>(initial)
  const t = (pt: string, en: string) => (state?.lang === 'en-US' ? en : pt)
  const fail = () =>
    error(
      t(
        'Confira a senha, o formato do arquivo e o vínculo com o paciente.',
        'Check the password, file and patient assignment.',
      ),
    )
  function load(s: State) {
    current.current = s
    set(s)
    if (inbound) show('receive')
  }
  useEffect(() => {
    store()
      .then((db) => db.read())
      .then((s) => {
        if (!s) load(initial)
        else if (JSON.parse(s).enc) lock(s)
        else load(schema.parse(JSON.parse(s)))
      })
      .catch(() => error('Falha na leitura local / Local read error'))
  }, [])
  useEffect(() => {
    if (!key) return
    let timer: number
    const reset = () => {
      clearTimeout(timer)
      timer = window.setTimeout(() => queue.then(() => location.reload()), 300000)
    }
    reset()
    window.addEventListener('pointerdown', reset)
    window.addEventListener('keydown', reset)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointerdown', reset)
      window.removeEventListener('keydown', reset)
    }
  }, [key])
  const link = raw ? portal + encode(raw) : ''
  useEffect(() => {
    let canceled = false
    image('')
    if (link && link.length < 2950)
      QRCode.toDataURL(link, { errorCorrectionLevel: 'L', scale: 6 })
        .then((s) => {
          if (!canceled) image(s)
        })
        .catch(() => {})
    return () => {
      canceled = true
    }
  }, [link])
  function save(patch: Partial<State>, secret = key) {
    const next = { ...current.current, ...patch }
    current.current = next
    set(next)
    busy(true)
    queue = queue
      .then(async () => {
        const db = await store()
        await db.write(await seal(next, secret))
      })
      .catch(() => error('Falha ao salvar / Save failed'))
      .finally(() => busy(false))
  }
  async function deviceUnlock() {
    setChecking(true)
    try {
      const { secret } = await device.unlock({
        reason: 'Desbloquear OpenMetria / Unlock OpenMetria',
      })
      const result = await openWithSecret(locked, secret)
      const restored = schema.parse(result.value)
      setKey(result.key)
      load(restored)
      password('')
      lock('')
      error('')
    } catch (cause) {
      const code = (cause as { code?: unknown })?.code
      const message = cause instanceof Error ? cause.message : String(cause)
      const normalized = message.toLowerCase()
      const invalidated =
        code === 'biometric_set_changed' ||
        normalized.includes('biometric_set_changed') ||
        normalized.includes('biometric enrollment changed')
      if (native) await refreshBio()
      error(
        invalidated
          ? t(
              'O vínculo biométrico foi invalidado após uma mudança nas digitais. Desbloqueie com a senha local e ative a biometria novamente.',
              'The biometric link was invalidated after an enrollment change. Unlock with your local password and enable biometrics again.',
            )
          : t(
              'A biometria não foi confirmada. Tente novamente.',
              'Biometric verification was not confirmed. Try again.',
            ),
      )
    } finally {
      setChecking(false)
    }
  }
  async function toggleDevice() {
    setChecking(true)
    error('')
    try {
      if (bio.enabled) await device.disable()
      else {
        await queue
        const raw = await (await store()).read()
        if (!raw || !key || JSON.parse(raw).salt !== key.salt) throw Error()
        const secret = await enrollmentSecret(raw, pass)
        await device.enable({
          secret,
          reason: t('Ativar biometria no OpenMetria', 'Enable OpenMetria biometrics'),
        })
      }
    } catch {
      error(
        t(
          'Não foi possível alterar o desbloqueio. Confira a senha local e a compatibilidade do aparelho.',
          'Unable to change unlock settings. Check your local password and device support.',
        ),
      )
    } finally {
      password('')
      await refreshBio()
      setChecking(false)
    }
  }
  async function changeLocalPassword() {
    setChecking(true)
    try {
      const nextKey = await derive(pass)
      await queue
      if ((await device.status()).enabled) await device.disable()
      await (await store()).write(await seal(current.current, nextKey))
      setKey(nextKey)
      error('')
      password('')
    } catch {
      error(t('Não foi possível salvar a senha.', 'Could not save the password.'))
    } finally {
      await refreshBio()
      setChecking(false)
    }
  }
  function close() {
    show('')
    change('')
    password('')
    pack('')
    image('')
    scan(false)
    send(undefined)
    select('')
    error('')
  }
  const field = (
    <input
      aria-label="Senha"
      type="password"
      autoComplete="off"
      placeholder={t('Senha ou PIN • 6+ caracteres', 'Password or PIN • 6+ characters')}
      value={pass}
      onChange={(e) => {
        password(e.target.value)
        if (modal === 'share') pack('')
      }}
    />
  )
  if (!state)
    return (
      <div className="box center">
        {locked ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (checking) return
              setChecking(true)
              try {
                const result = await open(locked, pass)
                setKey(result.key)
                load(schema.parse(result.value))
                password('')
                lock('')
                error('')
              } catch {
                fail()
              } finally {
                setChecking(false)
              }
            }}
          >
            <h2>OpenMetria</h2>
            {field}
            <button disabled={checking}>Desbloquear / Unlock</button>
            {bio.enabled && bio.available && (
              <button type="button" disabled={checking} onClick={deviceUnlock}>
                {native ? 'Usar biometria / Use biometrics' : 'Usar chave de acesso / Use passkey'}
              </button>
            )}
          </form>
        ) : (
          !err && '…'
        )}
        {err}
      </div>
    )
  const mode = state.mode,
    patient = mode === 'patient'
  function share(p: Packet) {
    if (p.kind === 'return' && p.assignments)
      p = { ...p, assignments: p.assignments.filter((a) => a.patientId === 'self') }
    send(p)
    show('share')
    pack(JSON.stringify(p))
  }
  const props = {
    data: state[mode],
    update: (patch: Partial<Data>) => save({ [mode]: { ...current.current[mode], ...patch } }),
    lang: state.lang,
    share,
    receive: () => show('receive'),
    profile: () => show('profile'),
  }
  async function receive(inputs: string[]) {
    try {
      let next = current.current
      for (const s of inputs) {
        const { value } = await open(decode(s), pass)
        if (value.version === 1) {
          if (
            inputs.length !== 1 ||
            !confirm(
              t(
                'Substituir todos os dados locais pelo backup?',
                'Replace all local data with this backup?',
              ),
            )
          )
            return
          next = schema.parse(value)
        } else {
          const dest = value.kind === 'assign' ? 'patient' : 'clinician'
          next = { ...next, mode: dest, [dest]: merge(next[dest], value, target) }
        }
      }
      save(next)
      close()
    } catch {
      fail()
    }
  }
  const contacts = (
    <div className="contacts">
      {t('Não é um canal de emergência.', 'Not an emergency service.')}{' '}
      <a href={'tel:' + state.support}>
        {state.country === 'Brasil' ? 'CVV' : t('Apoio', 'Support')} {state.support}
      </a>{' '}
      ·{' '}
      <a href={'tel:' + state.emergency}>
        {state.country === 'Brasil' ? 'SAMU' : t('Emergência', 'Emergency')} {state.emergency}
      </a>
    </div>
  )
  return (
    <div className={'shell ' + state.theme}>
      <header className="top">
        <div className="bar">
          <strong>
            <img src="./icon.svg" alt="" />
            OpenMetria
          </strong>
          <div className="toggle">
            {(['patient', 'clinician'] as const).map((m, i) => (
              <button key={m} aria-pressed={m === mode} onClick={() => save({ mode: m })}>
                {i ? <Stethoscope /> : <HeartPulse />}
                {i ? t('Profissional', 'Professional') : t('Paciente', 'Patient')}
              </button>
            ))}
          </div>
          <div className="tools">
            {saving && '…'}
            {key && (
              <button
                aria-label={t('Bloquear', 'Lock')}
                onClick={() => queue.then(() => location.reload())}
              >
                <LockKeyhole />
              </button>
            )}
            <button aria-label={t('Configurações', 'Settings')} onClick={props.profile}>
              <Settings />
            </button>
          </div>
        </div>
      </header>
      {err && !modal && <p role="alert">{err}</p>}
      {native && (
        <UpdateNotice updates={updates} en={state.lang === 'en-US'} show={props.profile} />
      )}
      <main>{patient ? <Patient {...props} /> : <Clinical {...props} />}</main>
      <footer>
        {t(
          'Não realiza diagnóstico, não interpreta resultados clinicamente e não é um dispositivo médico.',
          'No diagnosis or clinical interpretation. This is not a medical device.',
        )}
        {contacts}
      </footer>
      {modal && (
        <div className="shade">
          <section role="dialog" aria-modal="true" className="box">
            <button
              className="close"
              aria-label={t('Fechar', 'Close')}
              disabled={checking}
              onClick={close}
            >
              <X />
            </button>
            {modal === 'profile' ? (
              <>
                <h2>{t('Perfil e privacidade', 'Profile & privacy')}</h2>
                {Capacitor.getPlatform() === 'ios' && (
                  <p>
                    <a
                      href="https://github.com/g0dswer/OpenMetria/blob/main/docs/privacy-ios.md"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t('Política de privacidade', 'Privacy policy')}
                    </a>
                  </p>
                )}
                <label>
                  Idioma / Language
                  <select
                    value={state.lang}
                    onChange={(e) => save({ lang: e.target.value as State['lang'] })}
                  >
                    <option value="pt-BR">Português</option>
                    <option value="en-US">English</option>
                  </select>
                </label>
                <button onClick={() => save({ theme: state.theme === 'light' ? 'dark' : 'light' })}>
                  {t('Alternar tema', 'Toggle theme')}
                </button>
                {native && <UpdatePanel updates={updates} en={state.lang === 'en-US'} />}
                <h3>{t('Meus dados', 'My data')}</h3>
                <p>
                  {key
                    ? t(
                        'Proteção ativa. Bloqueio após 5 minutos.',
                        'Protected. Locks after 5 minutes.',
                      )
                    : t(
                        'Sem senha local. Defina uma senha para criptografar os dois modos.',
                        'Unprotected. Set a password to encrypt both modes.',
                      )}
                </p>
                <fieldset className="vault-controls" disabled={checking}>
                  {field}
                  {key && (
                    <>
                      <h4>
                        {native ? t('Biometria', 'Biometrics') : t('Chave de acesso', 'Passkey')}
                      </h4>
                      <p>
                        {bio.enabled
                          ? t(
                              'Ativado. A troca da senha desativa este atalho.',
                              'Enabled. Changing the password disables this shortcut.',
                            )
                          : !bio.available
                            ? t(
                                'Indisponível neste dispositivo. Continue usando a senha.',
                                'Unavailable on this device. Continue using your password.',
                              )
                            : native
                              ? t(
                                  'Digite sua senha local acima e confirme com uma biometria cadastrada no dispositivo.',
                                  'Enter your local password above and confirm with a biometric enrolled on the device.',
                                )
                              : t(
                                  'Digite sua senha local acima. O navegador precisa de suporte a PRF e poderá pedir biometria ou PIN.',
                                  'Enter your local password above. Your browser needs PRF support and may request biometrics or a PIN.',
                                )}
                      </p>
                      {(bio.enabled || bio.available) && (
                        <button
                          disabled={!bio.enabled && (saving || pass.length < 6)}
                          onClick={toggleDevice}
                        >
                          {bio.enabled
                            ? native
                              ? t('Desativar biometria', 'Disable biometrics')
                              : t('Desativar chave de acesso', 'Disable passkey')
                            : native
                              ? t('Ativar biometria', 'Enable biometrics')
                              : t('Ativar chave de acesso', 'Enable passkey')}
                        </button>
                      )}
                    </>
                  )}
                  <button disabled={pass.length < 6 || saving} onClick={changeLocalPassword}>
                    {key
                      ? t('Trocar senha local', 'Change local password')
                      : t('Definir senha local', 'Set local password')}
                  </button>
                </fieldset>
                <button
                  disabled={pass.length < 6}
                  onClick={async () =>
                    file(await seal(state, await derive(pass)), 'openmetria.enc')
                  }
                >
                  {t('Backup com a senha digitada', 'Back up with entered password')}
                </button>
                <button onClick={() => file(JSON.stringify(state), 'openmetria.json')}>JSON</button>
                <button
                  onClick={() =>
                    file(
                      'mode,table,json\n' +
                        (['patient', 'clinician'] as const)
                          .flatMap((m) =>
                            Object.entries(state[m]).flatMap(([k, v]) =>
                              [v]
                                .flat()
                                .map(
                                  (r) =>
                                    m +
                                    ',' +
                                    k +
                                    ',"' +
                                    JSON.stringify(r).replaceAll('"', '""') +
                                    '"',
                                ),
                            ),
                          )
                          .join('\n'),
                      'openmetria.csv',
                    )
                  }
                >
                  CSV
                </button>
                <button
                  onClick={() => {
                    password('')
                    show('receive')
                  }}
                >
                  {t('Importar ou restaurar', 'Import or restore')}
                </button>
                <button
                  className="danger"
                  onClick={async () => {
                    if (
                      confirm(
                        t(
                          'Apagar definitivamente ambos os modos neste dispositivo?',
                          'Erase both modes on this device permanently?',
                        ),
                      )
                    ) {
                      await queue
                      try {
                        await device.disable()
                      } catch {
                        error(t('Falha ao remover desbloqueio.', 'Unable to remove unlock method.'))
                        return
                      }
                      await (await store()).erase()
                      location.reload()
                    }
                  }}
                >
                  {t('Apagar dados locais', 'Erase local data')}
                </button>
                <h3>{t('Contatos de crise', 'Crisis contacts')}</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const f = new FormData(e.currentTarget)
                    save({
                      country: String(f.get('country')),
                      support: String(f.get('support')),
                      emergency: String(f.get('emergency')),
                    })
                    close()
                  }}
                >
                  {(['country', 'support', 'emergency'] as const).map((k, i) => (
                    <label key={k}>
                      {t(['País', 'Apoio', 'Emergência'][i], k)}
                      <input
                        name={k}
                        defaultValue={state[k]}
                        required
                        pattern={i ? '[+0-9]{1,16}' : undefined}
                      />
                    </label>
                  ))}
                  <button>{t('Salvar', 'Save')}</button>
                </form>
              </>
            ) : modal === 'receive' ? (
              <>
                <h2>{t('Receber dados', 'Receive data')}</h2>
                <textarea
                  aria-label="Pacote"
                  value={input}
                  placeholder={t('Cole o link ou JSON', 'Paste link or JSON')}
                  onChange={(e) => change(e.target.value)}
                />
                {field}
                <p>
                  {t(
                    'Senha apenas para pacotes protegidos. Em lote, use a mesma senha.',
                    'Only for encrypted packets. Use one password per batch.',
                  )}
                </p>
                {!!state.clinician.patients.length && (
                  <select value={target} onChange={(e) => select(e.target.value)}>
                    <option value="">
                      {t(
                        'Paciente para diário ou escala avulsa',
                        'Patient for diary or standalone scale',
                      )}
                    </option>
                    {state.clinician.patients.map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
                <button disabled={!input} onClick={() => receive([input])}>
                  {t('Importar', 'Import')}
                </button>
                <button onClick={() => scan(!camera)}>
                  <ScanLine /> QR Code
                </button>
                {camera && (
                  <Scanner
                    onRead={(s) => {
                      change(s)
                      scan(false)
                    }}
                  />
                )}
                <input
                  type="file"
                  multiple
                  accept={Capacitor.getPlatform() === 'android' ? '*/*' : '.enc,.json'}
                  onChange={async (e) => {
                    const files = Array.from(e.target.files ?? [])
                    if (files.length) {
                      if (files.some((f) => !/\.(enc|json)$/i.test(f.name))) {
                        e.currentTarget.value = ''
                        error(
                          t(
                            'Selecione apenas arquivos de backup .enc ou .json.',
                            'Select only .enc or .json backup files.',
                          ),
                        )
                        return
                      }
                      const batch = await Promise.all(files.map((f) => f.text()))
                      if (batch.length === 1) change(batch[0])
                      else await receive(batch)
                    }
                  }}
                />
              </>
            ) : (
              <>
                <h2>{t('Compartilhar', 'Share')}</h2>
                <p>
                  {t(
                    'Quem tiver o link poderá ler os dados. Para proteger, use uma senha combinada por outro canal.',
                    'Anyone with the link can read the data. Agree on a password separately.',
                  )}
                </p>
                {field}
                <button
                  disabled={pass.length < 6}
                  onClick={async () => pack(await seal(packet, await derive(pass)))}
                >
                  {t('Criptografar', 'Encrypt')}
                </button>
                {raw && (
                  <>
                    <textarea
                      aria-label="Link"
                      readOnly
                      value={link}
                      onClick={(e) => e.currentTarget.select()}
                    />
                    {qr ? (
                      <img className="qr" src={qr} alt="QR Code" />
                    ) : (
                      <p>
                        {t(
                          'Para pacotes grandes, envie o arquivo.',
                          'Send large packets as a file.',
                        )}
                      </p>
                    )}
                    <button
                      onClick={async (e) => {
                        const btn = e.currentTarget
                        await navigator.clipboard.writeText(link)
                        btn.textContent = t('Copiado', 'Copied')
                      }}
                    >
                      <Copy />
                      {t('Copiar link', 'Copy link')}
                    </button>
                    <button onClick={() => file(raw, pass ? 'openmetria.enc' : 'openmetria.json')}>
                      <Download />
                      {t('Arquivo', 'File')}
                    </button>
                    {(native || !!navigator.share) && (
                      <button
                        onClick={async () => {
                          try {
                            if (native)
                              await (await import('@capacitor/share')).Share.share({ url: link })
                            else await navigator.share({ url: link })
                          } catch {}
                        }}
                      >
                        <Share2 />
                        {t('Enviar', 'Send')}
                      </button>
                    )}
                  </>
                )}
              </>
            )}
            {err && <p role="alert">{err}</p>}
          </section>
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
