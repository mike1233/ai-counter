// Vaste inhoud van de app: de standaardwaarden. Aanpassen kan in de code of via Instellingen.
// Dit bestand importeert niets, zodat er geen kringverwijzingen ontstaan.

// Elke vloek wordt actief zodra de teller van het onderwerp `at` bereikt en blijft daarna aan.
// Voeg hier gerust nieuwe toe: geef ze een `key` en gebruik die in app.vue / de CSS.
export const curses = [
  { at: 1, key: 'tilt', name: 'De teller hangt scheef (en steeds schever)' },
  { at: 3, key: 'comic', name: 'Comic Sans' },
  { at: 5, key: 'puke', name: 'Kotsgroene achtergrond' },
  { at: 8, key: 'jitter', name: 'De knop heeft koffie op' },
  { at: 10, key: 'marquee', name: 'Lichtkrant' },
  { at: 13, key: 'rain', name: 'Emoji-regen' },
  { at: 16, key: 'wobble', name: 'Zeeziekte' },
  { at: 20, key: 'mirror', name: 'Spiegelschrift' },
  { at: 25, key: 'disco', name: 'Disco' },
  { at: 30, key: 'cursor', name: 'Je cursor is gekaapt' },
  { at: 35, key: 'roman', name: 'Romeinse cijfers' },
  { at: 42, key: 'glitch', name: 'Chromatische aberratie' },
  { at: 50, key: 'flip', name: "Titel op z'n kop" },
  { at: 67, key: 'hacked', name: 'Gehackt door een Russische trollenfabriek' },
  { at: 69, key: 'nice', name: 'nice' },
  { at: 100, key: 'ascend', name: 'Ascensie' }
] as const

export type CurseKey = (typeof curses)[number]['key']

// ---------- Onderwerpen ----------

export interface TopicTexts {
  title: string
  subtitle: string
  hackedTitle: string
  hackedSubtitle: string
  marquee: string
  hackBanner: string
  quotes: string[]
  trollQuotes: string[]
  trollNames: string[]
  buttonLabels: string[]
  bingo: string[] // vakjes voor de buzzword-bingo
}

export const textStringKeys = ['title', 'subtitle', 'marquee', 'hackedTitle', 'hackedSubtitle', 'hackBanner'] as const
export const textListKeys = ['quotes', 'buttonLabels', 'trollQuotes', 'trollNames', 'bingo'] as const
export type TextStringKey = (typeof textStringKeys)[number]
export type TextListKey = (typeof textListKeys)[number]

export interface TopicDefaults {
  id: string
  name: string
  icon: string
  emoji: string[] // voor de emoji-regen; de eerste is ook de cursor
  words: string[] // microfoonwoorden, genormaliseerd (kleine letters, geen leestekens)
  texts: TopicTexts
}

export const builtInTopics: TopicDefaults[] = [
  {
    id: 'ai',
    name: 'AI',
    icon: 'i-lucide-bot',
    emoji: ['🤖', '✨', '🧠', '💸', '🔮'],
    words: ['ai', 'a i', 'ee ai', 'ei ai', 'eh ai', 'artificial intelligence', 'kunstmatige intelligentie'],
    texts: {
      title: 'AI-teller',
      subtitle: 'Hoe vaak iemand "gewoon AI" als oplossing aandroeg',
      hackedTitle: 'ИИ-СЧЁТЧИК',
      hackedSubtitle: 'Сколько раз кто-то предложил «просто ИИ»',
      marquee: 'AI IS DE OPLOSSING ✨',
      hackBanner: '☠ HACKED BY TROLL FARM ☠ ВЗЛОМАНО ☠ ВАШ ИИ ТЕПЕРЬ НАШ ИИ ☠',
      quotes: [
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
      ],
      trollQuotes: [
        'Очень хороший ИИ, 10/10 👍',
        'Я обычный голландский человек и я люблю ИИ',
        'ИИ — это решение. Вопросов нет.',
        'Hallo ik ben echte Nederlander, AI is heel goed 🇳🇱',
        'Подписывайтесь на наш канал 📢',
        'Bericht goedgekeurd door 4.000 echte accounts',
        'Слава нейросетям!',
        'Ik ben Henk uit Amsterdam (echt)'
      ],
      trollNames: [
        'patriot_bot_4821',
        'henk_nl_1987',
        'ivan.ai',
        'echte_nederlander_07',
        'trollfarm_intern',
        'user8837261'
      ],
      buttonLabels: [
        'Iemand zei AI',
        'Alweer AI',
        'AI. Natuurlijk.',
        'AI AI AI',
        'help',
        'MAAK HET STOPPEN',
        'ik ben ook AI nu'
      ],
      bingo: [
        'ChatGPT',
        'Copilot',
        'Claude',
        'Gemini',
        'LLM',
        'prompt',
        'agent',
        'agentic',
        'hallucineren',
        'het model',
        'fine-tunen',
        'vector database',
        'RAG',
        'automatiseren',
        'innovatie',
        'game changer',
        'de toekomst',
        'productiviteit',
        'efficiënter',
        'proof of concept',
        'pilot',
        'token',
        'workflow',
        'use case',
        'schaalbaar'
      ]
    }
  },
  {
    id: 'po',
    name: 'Product owner',
    icon: 'i-lucide-crown',
    emoji: ['👑', '🙋', '❓', '🧭', '📋'],
    words: [
      'product owner',
      'productowner',
      'po',
      'p o',
      'producteigenaar',
      'product eigenaar',
      'wie beslist dat',
      'wie bepaalt dat'
    ],
    texts: {
      title: 'PO-teller',
      subtitle: 'Hoe vaak we een product owner misten',
      hackedTitle: 'ПРОДАКТ-ОУНЕР',
      hackedSubtitle: 'Вакансия открыта с 2023 года',
      marquee: 'WIE IS ER EIGENLIJK PRODUCT OWNER? 🙋',
      hackBanner: '☠ HACKED BY TROLL FARM ☠ 404 PRODUCT OWNER NOT FOUND ☠ ПРОДАКТ-ОУНЕР НЕ НАЙДЕН ☠',
      quotes: [
        'Wie gaat dit prioriteren?',
        'Dat is eigenlijk een PO-vraag…',
        'Wie beslist dit eigenlijk?',
        'Moeten we dit niet even bij de PO checken? Oh wacht.',
        'Wie is hier de stakeholder van?',
        'Dat bepalen we in de refinement. Welke refinement?',
        'Kan iemand de roadmap pakken? We hebben geen roadmap.',
        'Laten we het team het zelf laten kiezen. Weer.',
        'Wie praat er eigenlijk met de klant?',
        'Must-have of nice-to-have? Niemand weet het.'
      ],
      trollQuotes: [
        'Я ваш новый продакт-оунер 👑',
        'Ik ben de PO nu. Bron: vertrouw me.',
        'Вакансия PO: зарплата — ИИ',
        'Prioriteit 1: alles',
        'Hallo ik ben Henk, echte product owner uit Utrecht',
        'Roadmap goedgekeurd door 3.000 echte accounts'
      ],
      trollNames: ['po_bot_9000', 'henk_productowner', 'scrum_ivan', 'stakeholder_4821', 'echte_agile_coach'],
      buttonLabels: [
        'Geen PO',
        'Alweer geen PO',
        'Wie beslist dit?',
        'PO? PO??',
        'help',
        'VACATURE PLAATSEN',
        'ik ben nu de PO'
      ],
      bingo: [
        'prioriteit',
        'stakeholder',
        'roadmap',
        'scope',
        'deadline',
        'MVP',
        'waarde',
        'business value',
        'de klant',
        'eigenaarschap',
        'besluit',
        'draagvlak',
        'escaleren',
        'afstemmen',
        'parkeren',
        'out of scope',
        'requirement',
        'visie',
        'strategie',
        'KPI',
        'OKR',
        'kwartaal',
        'sprint review',
        'demo',
        'feedback'
      ]
    }
  },
  {
    id: 'backlog',
    name: 'Backlog',
    icon: 'i-lucide-list-todo',
    emoji: ['🎫', '📋', '🗂️', '🔥', '🧟'],
    words: ['backlog', 'back log', 'jira', 'ticket', 'tickets', 'refinement', 'user story', 'story points', 'epic'],
    texts: {
      title: 'Backlog-teller',
      subtitle: 'Hoe vaak de backlog ons weer in de weg zat',
      hackedTitle: 'БЭКЛОГ-СЧЁТЧИК',
      hackedSubtitle: 'Тикетов в бэклоге: ∞',
      marquee: 'DE BACKLOG IS EEN ROMMEL 🔥',
      hackBanner: '☠ HACKED BY TROLL FARM ☠ ВАШ БЭКЛОГ ТЕПЕРЬ НАШ БЭКЛОГ ☠ 9999+ TICKETS ☠',
      quotes: [
        'Staat dat in de backlog?',
        'Maak er maar een ticket van.',
        'Ticket #4812: backlog opruimen (sinds 2023)',
        'Die story is al drie sprints "bijna klaar".',
        'Welke van de vier tickets hierover is de goede?',
        'Dat zit vast ergens in een epic.',
        'Even refinen. Over een maand.',
        'We hebben 400 tickets en geen idee welke belangrijk is.',
        'Is dit een bug of een feature? Ja.',
        'Ik zet het wel bovenaan. Naast de andere 30.'
      ],
      trollQuotes: [
        'Тикет закрыт как «не будет исправлено» ✅',
        'Backlog opgeruimd door 5.000 echte accounts',
        'Я переместил всё в «Готово» 👍',
        'Hallo ik ben Henk, ik heb alle tickets op prio 1 gezet',
        'Story points: ∞'
      ],
      trollNames: ['jira_bot_2023', 'ticket_ivan', 'henk_scrummaster', 'sprint_patriot', 'backlog_intern'],
      buttonLabels: [
        'Backlog-ellende',
        'Alweer de backlog',
        'Nog een ticket',
        'TICKETS TICKETS',
        'help',
        'ARCHIVEER ALLES',
        'ik ben nu een ticket'
      ],
      bingo: [
        'ticket',
        'Jira',
        'epic',
        'user story',
        'story points',
        'refinement',
        'sprint',
        'bug',
        'prio',
        'blokkade',
        'definition of done',
        'acceptatiecriteria',
        'technische schuld',
        'tech debt',
        'later',
        'volgende sprint',
        'grooming',
        'inschatting',
        'velocity',
        'burndown',
        'stand-up',
        'retro',
        'duplicaat',
        "won't fix",
        'in progress'
      ]
    }
  }
]

// Algemene vergadertaal: voor nieuwe onderwerpen, en als aanvulling als een bingolijst te kort is
export const meetingBuzzwords = [
  'synergie',
  'laaghangend fruit',
  'even sparren',
  'offline oppakken',
  'helikopterview',
  'pragmatisch',
  'quick win',
  'op de radar',
  'terugkoppelen',
  'agenderen',
  'actiepunt',
  'aanhaken',
  'alignment',
  'ownership',
  'impact',
  'next level',
  'ik deel even mijn scherm',
  'je staat op mute',
  'kun je me horen',
  'nog één dingetje',
  'hard stop',
  'een stapje terug',
  'buiten de kaders',
  'meenemen',
  'in de basis'
]

// Standaardwaarden voor een zelf toegevoegd onderwerp
export function genericTopic(id: string, name: string): TopicDefaults {
  const upper = name.toUpperCase()
  return {
    id,
    name,
    icon: 'i-lucide-message-circle-warning',
    emoji: ['😩', '🙃', '💀', '🔥', '🫠'],
    words: [],
    texts: {
      title: `${name}-teller`,
      subtitle: `Hoe vaak "${name}" weer voorbijkwam`,
      hackedTitle: `${upper}-СЧЁТЧИК`,
      hackedSubtitle: 'Всё под контролем 👍',
      marquee: `${upper} ${upper} ${upper} 🔥`,
      hackBanner: '☠ HACKED BY TROLL FARM ☠ ВЗЛОМАНО ☠',
      quotes: [
        'Daar gaan we weer.',
        'Hadden we dit niet al besproken?',
        'Zet het maar op de lijst.',
        'Volgende keer beter.',
        'Dit is prima. 🔥'
      ],
      trollQuotes: [...builtInTopics[0]!.texts.trollQuotes],
      trollNames: [...builtInTopics[0]!.texts.trollNames],
      buttonLabels: [`Daar is ${name} weer`, 'Alweer', 'Serieus?', 'help', 'MAAK HET STOPPEN'],
      bingo: [...meetingBuzzwords]
    }
  }
}

// Iconen om uit te kiezen voor een onderwerp (Lucide)
export const topicIcons = [
  'i-lucide-bot',
  'i-lucide-crown',
  'i-lucide-list-todo',
  'i-lucide-message-circle-warning',
  'i-lucide-calendar-clock',
  'i-lucide-bug',
  'i-lucide-flame',
  'i-lucide-coffee',
  'i-lucide-clock',
  'i-lucide-users',
  'i-lucide-presentation',
  'i-lucide-git-merge',
  'i-lucide-server-crash',
  'i-lucide-shield-alert',
  'i-lucide-banknote',
  'i-lucide-rocket',
  'i-lucide-brain',
  'i-lucide-skull'
]

export const MAX_TOPICS = 9 // sneltoetsen 1–9

export function toRoman(n: number): string {
  if (n <= 0) return 'nulla'
  const map: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I']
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
