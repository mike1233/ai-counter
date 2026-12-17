// Voortgang (en optioneel instellingen) overzetten tussen devices zonder server:
// alles zit in een code, die ook in een link (#sync=...) of QR-code past.
//
// AIC1.<base64url JSON>          oude versie, alleen de teller (wordt nog gelezen)
// AIC2.<base64url deflate JSON>  huidige versie, gecomprimeerd, kan instellingen bevatten

export interface TransferPayload {
  // Teller per onderwerp-id; oude codes (één getal) worden { ai: n }
  counts: Record<string, number>
  createdAt: number
  // Ruwe instellingen; nog door sanitizeSettings halen voor gebruik
  settings?: unknown
  // Behaalde trofeeën (id → tijdstip); nog door sanitizeUnlocked halen
  achievements?: unknown
}

// Tellers controleren: alleen geldige onderwerp-ids en hele getallen
export function sanitizeCounts(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [id, v] of Object.entries(raw)) {
    const n = Number(v)
    if (/^[a-z0-9-]{1,40}$/.test(id) && Number.isInteger(n) && n > 0 && n <= 1_000_000) out[id] = n
  }
  return out
}

const V1 = 'AIC1.'
const V2 = 'AIC2.'

function bytesToBase64Url(bytes: Uint8Array) {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBytes(text: string) {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(bin, c => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([new Uint8Array(bytes)]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

export async function encodeTransfer(
  counts: Record<string, number>,
  settings?: unknown,
  achievements?: Record<string, number>
): Promise<string> {
  const payload: Record<string, unknown> = { c: counts, t: Date.now() }
  if (settings !== undefined) payload.s = settings
  if (achievements && Object.keys(achievements).length) payload.a = achievements
  const json = JSON.stringify(payload)
  const packed = await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw'))
  return V2 + bytesToBase64Url(packed)
}

// Accepteert een losse code of een complete link met #sync=...
export async function decodeTransfer(input: string): Promise<TransferPayload | null> {
  let code = input.trim()
  const hashIndex = code.indexOf('#sync=')
  if (hashIndex !== -1) code = code.slice(hashIndex + '#sync='.length)

  try {
    code = decodeURIComponent(code)
    let data: Record<string, unknown>
    if (code.startsWith(V2)) {
      const bytes = await pipe(base64UrlToBytes(code.slice(V2.length)), new DecompressionStream('deflate-raw'))
      data = JSON.parse(new TextDecoder().decode(bytes))
    } else if (code.startsWith(V1)) {
      data = JSON.parse(new TextDecoder().decode(base64UrlToBytes(code.slice(V1.length))))
    } else {
      return null
    }

    let counts: Record<string, number>
    if (typeof data?.c === 'number') {
      const n = data.c
      if (!Number.isInteger(n) || n < 0 || n > 1_000_000) return null
      counts = n > 0 ? { ai: n } : {}
    } else if (data?.c && typeof data.c === 'object') {
      counts = sanitizeCounts(data.c)
    } else {
      return null
    }
    const createdAt = Number(data?.t)
    return {
      counts,
      createdAt: Number.isFinite(createdAt) ? createdAt : 0,
      settings: data.s,
      achievements: data.a
    }
  } catch {
    return null
  }
}

export function transferLinkFor(code: string): string {
  return `${location.origin}${location.pathname}#sync=${code}`
}
