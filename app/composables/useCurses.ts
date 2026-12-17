// Elke vloek wordt actief zodra de teller `at` bereikt en blijft daarna aan.
// Voeg hier gerust nieuwe toe: geef ze een `key` en gebruik die in app.vue / de CSS.
export const curses = [
  { at: 1, key: 'tilt', name: 'De teller hangt scheef (en steeds schever)' },
  { at: 3, key: 'comic', name: 'Comic Sans' },
  { at: 5, key: 'puke', name: 'Kotsgroene achtergrond' },
  { at: 8, key: 'jitter', name: 'De knop heeft koffie op' },
  { at: 10, key: 'marquee', name: 'Lichtkrant' },
  { at: 13, key: 'rain', name: '🤖-regen' },
  { at: 16, key: 'wobble', name: 'Zeeziekte' },
  { at: 20, key: 'mirror', name: 'Spiegelschrift' },
  { at: 25, key: 'disco', name: 'Disco' },
  { at: 30, key: 'cursor', name: 'Je cursor is nu een robot' },
  { at: 35, key: 'roman', name: 'Romeinse cijfers' },
  { at: 42, key: 'glitch', name: 'Chromatische aberratie' },
  { at: 50, key: 'flip', name: 'Titel op z\'n kop' },
  { at: 67, key: 'hacked', name: 'Gehackt door een Russische trollenfabriek' },
  { at: 69, key: 'nice', name: 'nice' },
  { at: 100, key: 'ascend', name: 'Ascensie' }
] as const

export type CurseKey = typeof curses[number]['key']

export const quotes = [
  'Kunnen we hier niet gewoon AI op zetten?',
  'Heb je het al aan ChatGPT gevraagd?',
  'Een agent kan dat vast automatisch.',
  'Laten we er een LLM tussen hangen.',
  'Dat is toch gewoon een prompt?',
  'AI-first, toch?',
  'Gooi het in een vector database.',
  'Kan Copilot dat niet schrijven?',
  'We moeten echt iets met AI doen.',
  'Is dit al agentic?',
  'Gewoon even fine-tunen.',
  'Misschien moet de AI de AI aansturen.'
]

// Vanaf de 'hacked'-vloek nemen de bots de toasts over
export const trollQuotes = [
  'Очень хороший ИИ, 10/10 👍',
  'Я обычный голландский человек и я люблю ИИ',
  'ИИ — это решение. Вопросов нет.',
  'Hallo ik ben echte Nederlander, AI is heel goed 🇳🇱',
  'Подписывайтесь на наш канал 📢',
  'Bericht goedgekeurd door 4.000 echte accounts',
  'Слава нейросетям!',
  'Ik ben Henk uit Amsterdam (echt)'
]

export const trollNames = ['patriot_bot_4821', 'henk_nl_1987', 'ivan.ai', 'echte_nederlander_07', 'trollfarm_intern', 'user8837261']

export const buttonLabels = [
  'Iemand zei AI',
  'Alweer AI',
  'AI. Natuurlijk.',
  'AI AI AI',
  'help',
  'MAAK HET STOPPEN',
  'ik ben ook AI nu'
]

export function toRoman(n: number): string {
  if (n <= 0) return 'nulla'
  const map: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
  ]
  let out = ''
  for (const [v, s] of map) {
    while (n >= v) {
      out += s
      n -= v
    }
  }
  return out
}

export function useCurses() {
  const count = useState('ai-count', () => 0)

  onMounted(() => {
    count.value = Number(localStorage.getItem('ai-count') ?? 0) || 0
  })
  watch(count, v => localStorage.setItem('ai-count', String(v)))

  const active = computed(() => new Set<CurseKey>(curses.filter(c => count.value >= c.at).map(c => c.key)))
  const has = (key: CurseKey) => active.value.has(key)

  const unlocked = computed(() => curses.filter(c => count.value >= c.at))
  const next = computed(() => curses.find(c => c.at > count.value))
  const previousAt = computed(() => unlocked.value.at(-1)?.at ?? 0)
  const progressToNext = computed(() => {
    if (!next.value) return 100
    return ((count.value - previousAt.value) / (next.value.at - previousAt.value)) * 100
  })

  // 0..1, groeit door tot 100 zodat alles geleidelijk erger wordt
  const chaos = computed(() => Math.min(count.value / 100, 1))

  return { count, active, has, unlocked, next, progressToNext, chaos }
}
