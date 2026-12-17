// Voortgang overzetten tussen devices zonder server:
// de stand zit in een korte code, die ook in een link (#sync=...) of QR-code past.

export interface TransferPayload {
  count: number
  createdAt: number
}

const PREFIX = 'AIC1.'

function toBase64Url(text: string) {
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string) {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  return atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
}

export function encodeTransfer(count: number): string {
  return PREFIX + toBase64Url(JSON.stringify({ c: count, t: Date.now() }))
}

// Accepteert een losse code of een complete link met #sync=...
export function decodeTransfer(input: string): TransferPayload | null {
  let code = input.trim()
  const hashIndex = code.indexOf('#sync=')
  if (hashIndex !== -1) code = code.slice(hashIndex + '#sync='.length)
  code = decodeURIComponent(code)
  if (!code.startsWith(PREFIX)) return null

  try {
    const data = JSON.parse(fromBase64Url(code.slice(PREFIX.length)))
    const count = Number(data?.c)
    const createdAt = Number(data?.t)
    if (!Number.isInteger(count) || count < 0 || count > 1_000_000) return null
    return { count, createdAt: Number.isFinite(createdAt) ? createdAt : 0 }
  } catch {
    return null
  }
}

export function transferLink(count: number): string {
  return `${location.origin}${location.pathname}#sync=${encodeTransfer(count)}`
}
