// Luistert via de microfoon naar "AI" met de Web Speech API van de browser.
// Let op: in Chrome/Edge gaat het geluid naar Google/Microsoft voor de herkenning.

export const listenLanguages = [
  { label: 'Nederlands', value: 'nl-NL' },
  { label: 'English', value: 'en-US' }
]

// Varianten zoals de herkenning "AI" uitschrijft, in beide talen.
// De tekst wordt eerst genormaliseerd: kleine letters, "a.i." → "ai", leestekens weg.
const AI_PATTERN = /\b(ai|a i|ee ai|ei ai|eh ai|artificial intelligence|kunstmatige intelligentie)\b/

export function normalizeTranscript(text: string) {
  return text
    .toLowerCase()
    .replace(/\ba\.\s?i\.?/g, 'ai')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function mentionsAi(text: string) {
  return AI_PATTERN.test(normalizeTranscript(text))
}

export function useAiListener(onDetect: (transcript: string) => void) {
  const supported = ref(false)
  const listening = ref(false)
  const language = ref('nl-NL')
  const transcript = ref('')
  const lastHit = ref('')
  const error = ref('')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let recognition: any = null
  let session = 0
  // Per uitspraak hooguit één keer tellen, ook als de tussentijdse tekst steeds verandert
  const counted = new Set<string>()

  onMounted(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any
    supported.value = !!(w.SpeechRecognition || w.webkitSpeechRecognition)
  })

  function create() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition
    const r = new Recognition()
    r.continuous = true
    r.interimResults = true
    r.lang = language.value

    r.onstart = () => {
      session++
      counted.clear()
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    r.onresult = (event: any) => {
      let text = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece: string = event.results[i][0].transcript
        text += piece
        const key = `${session}:${i}`
        if (!counted.has(key) && mentionsAi(piece)) {
          counted.add(key)
          lastHit.value = piece.trim()
          onDetect(piece.trim())
        }
      }
      transcript.value = text.trim()
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    r.onerror = (event: any) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        error.value = 'Geen toegang tot de microfoon. Sta het toe in de adresbalk.'
        listening.value = false
      } else if (event.error === 'network') {
        error.value = 'Geen verbinding met de spraakherkenning.'
      } else {
        error.value = `Spraakherkenning: ${event.error}`
      }
    }

    // De browser stopt vanzelf na stilte of na een minuut: herstarten zolang we luisteren
    r.onend = () => {
      if (listening.value && recognition === r) {
        setTimeout(() => {
          if (listening.value && recognition === r) {
            try {
              r.start()
            } catch {
              // Was al gestart
            }
          }
        }, 250)
      }
    }

    return r
  }

  function start() {
    if (!supported.value || listening.value) return
    error.value = ''
    transcript.value = ''
    recognition = create()
    listening.value = true
    try {
      recognition.start()
    } catch {
      listening.value = false
    }
  }

  function stop() {
    listening.value = false
    transcript.value = ''
    recognition?.abort()
    recognition = null
  }

  function toggle() {
    if (listening.value) stop()
    else start()
  }

  // Taal wisselen tijdens het luisteren: opnieuw starten met de nieuwe taal
  watch(language, () => {
    if (listening.value) {
      stop()
      start()
    }
  })

  onUnmounted(stop)

  return { supported, listening, language, transcript, lastHit, error, toggle, start, stop }
}
