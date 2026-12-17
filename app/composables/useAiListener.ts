// Luistert via de microfoon naar de woorden van álle onderwerpen met de Web Speech API.
// Let op: in Chrome/Edge gaat het geluid naar Google/Microsoft voor de herkenning.
// Woorden, taal en telwijze komen uit de instellingen.

// Nog niet in de standaard DOM-types; Chrome/Edge kennen alleen de webkit-variant
type SpeechWindow = Window & {
  SpeechRecognition?: new () => any
  webkitSpeechRecognition?: new () => any
}

// onText krijgt alle gehoorde tekst (ook tussentijds), bijvoorbeeld voor de bingo
export function useAiListener(
  onDetect: (topicId: string, transcript: string) => void,
  onText?: (text: string) => void
) {
  const { settings, resolved } = useSettings()
  const supported = ref(false)
  const listening = ref(false)
  const transcript = ref('')
  const error = ref('')

  // Taal staat in de instellingen, zodat hij onthouden wordt
  const language = computed({
    get: () => settings.value.mic.language,
    set: (v: string) => {
      settings.value.mic.language = v
    }
  })
  let recognition: any = null
  let session = 0
  // Hoeveel er per uitspraak al geteld is; de tussentijdse tekst verandert steeds,
  // dus we tellen alleen wat erbij komt
  const counted = new Map<string, number>()

  onMounted(() => {
    const w: SpeechWindow = window
    supported.value = !!(w.SpeechRecognition || w.webkitSpeechRecognition)
  })

  function create() {
    const w: SpeechWindow = window
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition
    const r = new Recognition!()
    r.continuous = true
    r.interimResults = true
    r.lang = language.value

    r.addEventListener('start', () => {
      session++
      counted.clear()
    })
    r.addEventListener('result', (event: any) => {
      let text = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece: string = event.results[i][0].transcript
        text += piece
        onText?.(piece)
        // Elk onderwerp apart: "de AI moet de backlog opruimen" telt bij allebei
        for (const topic of resolved.value.topics) {
          const key = `${session}:${i}:${topic.id}`
          let hits = countMentions(piece, topic.words)
          if (settings.value.mic.mode === 'utterance') hits = Math.min(hits, 1)
          const already = counted.get(key) ?? 0
          if (hits > already) {
            counted.set(key, hits)
            for (let n = already; n < hits; n++) onDetect(topic.id, piece.trim())
          }
        }
      }
      transcript.value = text.trim()
    })
    r.addEventListener('error', (event: any) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        error.value = 'Geen toegang tot de microfoon. Sta het toe in de adresbalk.'
        listening.value = false
      } else if (event.error === 'network') {
        error.value = 'Geen verbinding met de spraakherkenning.'
      } else {
        error.value = `Spraakherkenning: ${event.error}`
      }
    })

    // De browser stopt vanzelf na stilte of na een minuut: herstarten zolang we luisteren
    r.addEventListener('end', () => {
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
    })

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

  return { supported, listening, language, transcript, error, toggle, start, stop }
}
