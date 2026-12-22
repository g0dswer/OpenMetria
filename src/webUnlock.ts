// Local WebAuthn PRF wrapping. The authenticator supplies the encryption key.
const storageKey = 'openmetria.web-unlock.v1'
type RecordV1 = { version: 1; id: string; salt: string; iv: string; body: string }
type PrfInputs = { prf: { eval: { first: Uint8Array<ArrayBuffer> } } }
type PrfOutputs = { prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } } }
const encode = (bytes: Uint8Array<ArrayBuffer>) => btoa(String.fromCharCode(...bytes))
const decode = (s: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))
function read(): RecordV1 | undefined {
  const raw = localStorage.getItem(storageKey)
  if (!raw) return
  const r = JSON.parse(raw) as RecordV1
  if (
    r.version !== 1 ||
    typeof r.id !== 'string' ||
    typeof r.salt !== 'string' ||
    typeof r.iv !== 'string' ||
    typeof r.body !== 'string' ||
    !decode(r.id).length ||
    decode(r.salt).length !== 32 ||
    decode(r.iv).length !== 12
  )
    throw Error('Invalid local credential')
  return r
}
async function available() {
  try {
    return (
      globalThis.isSecureContext === true &&
      typeof PublicKeyCredential !== 'undefined' &&
      !!navigator.credentials &&
      !!crypto.subtle &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    )
  } catch {
    return false
  }
}
async function unwrapKey(id: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>) {
  const credential = (await navigator.credentials.get({
    publicKey: {
      challenge: random(32),
      allowCredentials: [{ type: 'public-key', id, transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60000,
      extensions: { prf: { eval: { first: salt } } } as PrfInputs,
    },
  })) as PublicKeyCredential | null
  if (
    !credential ||
    credential.type !== 'public-key' ||
    encode(new Uint8Array(credential.rawId)) !== encode(id)
  )
    throw Error('Credential unavailable')
  const first = (credential.getClientExtensionResults() as PrfOutputs).prf?.results?.first
  if (!first || first.byteLength !== 32) throw Error('WebAuthn PRF unavailable')
  return crypto.subtle.importKey('raw', first, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
const aad = (id: string, salt: string) =>
  new TextEncoder().encode('OpenMetria web unlock v1:' + id + ':' + salt)
export const webUnlock = {
  async status(): Promise<{ available: boolean; enabled: boolean }> {
    const supported = await available()
    try {
      return { available: supported, enabled: !!read() }
    } catch {
      return { available: supported, enabled: false }
    }
  },
  async enable({ secret, reason }: { secret: string; reason: string }): Promise<void> {
    if (!secret || !(await available())) throw Error('Platform verification unavailable')
    const salt = random(32)
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: random(32),
        rp: { name: 'OpenMetria' },
        user: { id: random(32), name: 'OpenMetria', displayName: 'OpenMetria' },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        attestation: 'none',
        timeout: 60000,
        extensions: { prf: { eval: { first: salt } } } as PrfInputs,
      },
    })) as PublicKeyCredential | null
    if (!credential || credential.type !== 'public-key') throw Error('Credential unavailable')
    // Some authenticators support PRF only during a subsequent get().
    const ext = credential.getClientExtensionResults() as PrfOutputs
    if (ext.prf?.enabled === false || !ext.prf) throw Error('WebAuthn PRF unavailable')
    const id = encode(new Uint8Array(credential.rawId))
    const key = await unwrapKey(decode(id), salt)
    const iv = random(12)
    const salt64 = encode(salt)
    const body = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad(id, salt64) },
      key,
      new TextEncoder().encode(secret),
    )
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        id,
        salt: salt64,
        iv: encode(iv),
        body: encode(new Uint8Array(body)),
      } satisfies RecordV1),
    )
    void reason
  },
  async unlock({ reason }: { reason: string }): Promise<{ secret: string }> {
    const r = read()
    if (!r || !(await available())) throw Error('Platform verification unavailable')
    const key = await unwrapKey(decode(r.id), decode(r.salt))
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: decode(r.iv), additionalData: aad(r.id, r.salt) },
      key,
      decode(r.body),
    )
    void reason
    return { secret: new TextDecoder('utf-8', { fatal: true }).decode(plain) }
  },
  async disable(): Promise<void> {
    localStorage.removeItem(storageKey)
  },
}
