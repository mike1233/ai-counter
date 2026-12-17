// Herkennen van "AI" (en eigen woorden) in uitgeschreven spraak.
// Dit bestand importeert niets, zodat er geen kringverwijzingen ontstaan.

export const listenLanguages = [
  { label: 'Nederlands', value: 'nl-NL' },
  { label: 'English', value: 'en-US' }
]

// Kleine letters, afkortingen als "a.i." / "p.o." → "ai" / "po", leestekens weg, spaties samenvoegen
export function normalizeTranscript(text: string) {
  return text
    .toLowerCase()
    .replace(/(?<![\p{L}\p{N}])(\p{L})\.\s?(\p{L})\.?(?![\p{L}\p{N}])/gu, '$1$2')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Woorden moeten al genormaliseerd zijn. Langste eerst, zodat "ee ai" één keer telt en niet ook als "ai".
function buildPattern(words: string[]) {
  const list = [...new Set(words.filter(Boolean))].toSorted((a, b) => b.length - a.length)
  if (!list.length) return null
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`, 'gu')
}

export function countMentions(text: string, words: string[]) {
  const pattern = buildPattern(words)
  if (!pattern) return 0
  return normalizeTranscript(text).match(pattern)?.length ?? 0
}

export function mentionsAi(text: string, words: string[]) {
  return countMentions(text, words) > 0
}
