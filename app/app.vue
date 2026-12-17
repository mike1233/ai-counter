<script setup lang="ts">
const { activeId, topics, activeTopic, countOf, setCount, safeMode } = useCounter()
const { count, has, unlocked, next, progressToNext, chaos, customActive } = useCurses(() => activeTopic.value)
const { settings, resolved } = useSettings()
const trophies = useAchievements()
const bingo = useBingo()
const sound = useSound()
const meeting = useMeeting()
const toast = useToast()

const texts = computed(() => activeTopic.value.texts)
const intensity = computed(() => resolved.value.intensity)
useHead({ title: () => texts.value.title })

// Actief onderwerp verwijderd of onbekend? Dan naar het eerste
watchEffect(() => {
  if (!topics.value.some(t => t.id === activeId.value)) activeId.value = topics.value[0]!.id
})

// Hoofdkleur uit de instellingen live doorzetten naar Nuxt UI
const appConfig = useAppConfig()
watchEffect(() => {
  appConfig.ui.colors.primary = resolved.value.appearance.primary
})

const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!

// Tabblad even laten oplichten als er op de achtergrond geteld wordt
const flashing = ref(new Set<string>())
function flash(id: string) {
  flashing.value = new Set(flashing.value).add(id)
  setTimeout(() => {
    const s = new Set(flashing.value)
    s.delete(id)
    flashing.value = s
  }, 1500)
}

function increment(topicId = activeTopic.value.id, heard?: string, source: CountSource = 'click') {
  const topic = topics.value.find(t => t.id === topicId)
  if (!topic) return
  const n = countOf(topicId) + 1
  setCount(topicId, n)
  trophies.record(topicId, heard ? 'mic' : source)
  meeting.record(topicId)

  const isActive = topicId === activeTopic.value.id
  if (!isActive) flash(topicId)

  const enabled = enabledCursesFor(topic, safeMode.value)
  const newCurse = enabled.find(c => c.at === n)
  const hacked = enabled.some(c => c.key === 'hacked' && n >= c.at)
  // Bij een ander onderwerp dan het actieve: zeggen waar het bij hoort
  const where = isActive ? '' : `${topic.name} · `

  sound.play(newCurse ? 'curse' : heard ? 'mic' : 'count')

  const toastMode = settings.value.behavior.toasts
  if (toastMode === 'none') return

  if (newCurse) {
    toast.add({
      title: `Nieuwe vloek${isActive ? '' : ` bij ${topic.name}`}: ${newCurse.name}`,
      icon: 'i-lucide-skull',
      color: 'error'
    })
    return
  }
  if (toastMode === 'curses') return

  if (heard) {
    toast.add({
      title: `🎤 „${heard}"`,
      description: `${where}Gehoord! #${n}`,
      icon: topic.icon,
      color: 'warning',
      duration: 3000
    })
  } else if (hacked) {
    toast.add({
      title: pick(topic.texts.trollQuotes),
      description: `${where}@${pick(topic.texts.trollNames)} · ${Math.floor(Math.random() * 9000 + 1000)} likes`,
      icon: 'i-lucide-skull',
      color: 'success',
      duration: 2500
    })
  } else {
    toast.add({
      title: pick(topic.texts.quotes),
      description: `${where}#${n}`,
      icon: topic.icon,
      color: 'neutral',
      duration: 2500
    })
  }
}

function undo() {
  if (count.value > 0) {
    setCount(activeTopic.value.id, count.value - 1)
    sound.play('undo')
    meeting.unrecord(activeTopic.value.id)
    trophies.flag('undo')
  }
}

function reset() {
  if (
    confirm(
      `${activeTopic.value.name} resetten naar 0? De vloeken van dit onderwerp verdwijnen (voorlopig). Je trofeeën blijven.`
    )
  ) {
    if (count.value > 50) trophies.flag('resetRoulette')
    setCount(activeTopic.value.id, 0)
  }
}

const transferOpen = ref(false)
const settingsOpen = ref(false)
const trophiesOpen = ref(false)
const bingoOpen = ref(false)
const meetingOpen = ref(false)

// Lopende meeting: klok en stand voor de balk onderaan
const meetingNow = ref(Date.now())
watchEffect(onCleanup => {
  if (!meeting.active.value) return
  meetingNow.value = Date.now()
  const timer = setInterval(() => (meetingNow.value = Date.now()), 1000)
  onCleanup(() => clearInterval(timer))
})
const meetingClock = computed(() =>
  meeting.active.value ? formatDuration(meetingDuration(meeting.active.value, meetingNow.value)) : ''
)
const meetingTally = computed(() => {
  const m = meeting.active.value
  if (!m) return ''
  const counts = meetingCounts(m)
  return topics.value
    .filter(t => counts[t.id])
    .map(t => `${counts[t.id]}× ${t.name}`)
    .join(' · ')
})

let lastMic = { text: '', topic: '', t: 0 }
const mic = useAiListener((topicId, heard) => {
  if (heard === lastMic.text && topicId !== lastMic.topic && Date.now() - lastMic.t < 5000) {
    trophies.flag('doubleHit')
  }
  lastMic = { text: heard, topic: topicId, t: Date.now() }
  increment(topicId, heard, 'mic')
}, bingo.hear)

// ---------- Sneltoetsen ----------
// Spatie of A: actief onderwerp. 1–9: direct bij dat onderwerp, zonder te wisselen.
const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || (t instanceof HTMLElement && t.isContentEditable)
const modalOpen = () =>
  transferOpen.value ||
  settingsOpen.value ||
  trophiesOpen.value ||
  bingoOpen.value ||
  meetingOpen.value ||
  !!document.querySelector('[role="dialog"]')
const shortcutsOn = computed(() => settings.value.behavior.shortcuts)
const lastShortcut = computed(() => Math.min(topics.value.length, MAX_TOPICS))

function shortcut(run: () => void) {
  return () => {
    if (shortcutsOn.value && !modalOpen()) run()
  }
}

defineShortcuts({
  a: shortcut(() => increment(undefined, undefined, 'key')),
  ...Object.fromEntries(
    Array.from({ length: MAX_TOPICS }, (_, i) => [
      String(i + 1),
      shortcut(() => {
        const t = topics.value[i]
        if (t) increment(t.id, undefined, 'key')
      })
    ])
  )
})

function onKeydown(e: KeyboardEvent) {
  if (!shortcutsOn.value) return
  // Op een gefocuste knop doet de browser zelf al een klik bij spatie
  if (e.code !== 'Space' || e.target instanceof HTMLButtonElement || isTyping(e.target) || modalOpen()) return
  e.preventDefault()
  increment(undefined, undefined, 'key')
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))

// ---------- Weergave ----------

const tabItems = computed(() =>
  topics.value.map(t => ({
    label: t.name,
    value: t.id,
    icon: t.icon,
    badge: {
      label: String(countOf(t.id)),
      color: flashing.value.has(t.id) ? ('error' as const) : ('neutral' as const),
      variant: flashing.value.has(t.id) ? ('solid' as const) : ('subtle' as const),
      class: flashing.value.has(t.id) ? 'tab-flash' : undefined
    }
  }))
)

const display = computed(() => (has('roman') ? toRoman(count.value) : String(count.value)))

// ---------- Eigen vloeken ----------
// Alle effecten van de actieve eigen vloeken samengevoegd; bij botsingen wint de laatst ontgrendelde
type FloatEffect = Extract<CustomEffect, { type: 'float' }>
const fx = computed(() => {
  const out = {
    filters: [] as string[],
    background: undefined as string | undefined,
    font: undefined as string | undefined,
    anim: { counter: [], title: [], button: [], page: [] } as Record<AnimationTarget, string[]>,
    floats: [] as FloatEffect[],
    rain: [] as string[][],
    text: {} as Partial<Record<TextTarget, string>>
  }
  for (const c of customActive.value) {
    for (const e of c.effects) {
      switch (e.type) {
        case 'filter':
          out.filters.push(filterCss(e))
          break
        case 'background':
          out.background = e.gradient ? `linear-gradient(135deg, ${e.color1}, ${e.color2})` : e.color1
          break
        case 'font':
          out.font = fontCss(e.font)
          break
        case 'animation':
          out.anim[e.target].push(
            `custom-${e.animation} ${e.seconds}s ${e.animation === 'spin' ? 'linear' : 'ease-in-out'} infinite`
          )
          break
        case 'float':
          out.floats.push(e)
          break
        case 'rain':
          out.rain.push(e.emoji)
          break
        case 'text':
          out.text[e.target] = e.text
          break
      }
    }
  }
  return out
})
const animStyle = (target: AnimationTarget) =>
  fx.value.anim[target].length ? { animation: fx.value.anim[target].join(', ') } : undefined

const floatClasses: Record<FloatPosition, string> = {
  tl: 'top-20 left-6',
  tr: 'top-20 right-6',
  center: 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
  bl: 'bottom-32 left-6',
  br: 'bottom-32 right-6'
}
const floatAnimation = (e: FloatEffect) =>
  e.animation === 'none'
    ? undefined
    : `custom-${e.animation} ${e.animation === 'spin' ? '4s linear' : '1.2s ease-in-out'} infinite`

const titleText = computed(() => fx.value.text.title ?? (has('hacked') ? texts.value.hackedTitle : texts.value.title))
const subtitleText = computed(
  () => fx.value.text.subtitle ?? (has('hacked') ? texts.value.hackedSubtitle : texts.value.subtitle)
)

const buttonLabel = computed(() => {
  if (fx.value.text.button) return fx.value.text.button
  const labels = texts.value.buttonLabels
  return safeMode.value ? labels[0] : labels[Math.min(Math.floor(count.value / 15), labels.length - 1)]
})

const counterStyle = computed(() => ({
  transform: has('tilt') ? `rotate(${Math.min(count.value * 0.8, intensity.value.tiltMax)}deg)` : undefined,
  fontSize: `${(6 + chaos.value * 4) * resolved.value.appearance.counterScale}rem`
}))

const rootClasses = computed(() => ({
  'curse-comic': has('comic'),
  'curse-puke': has('puke'),
  'curse-disco': has('disco'),
  'curse-hacked': has('hacked')
}))

// Cursor wordt de eerste emoji van het onderwerp
const emojiCursor = computed(
  () =>
    `url("data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><text y="26" font-size="26">${activeTopic.value.emoji[0] ?? '🤖'}</text></svg>`
    )}") 16 16, auto`
)

const rootStyle = computed(() => ({
  cursor: has('cursor') ? emojiCursor.value : undefined,
  animationDuration: has('disco') ? `${intensity.value.discoSeconds}s` : undefined,
  background: fx.value.background,
  fontFamily: fx.value.font
}))

// Lichtkrant: tekst een paar keer herhalen zodat de balk vol loopt
const marqueeText = computed(() => Array(6).fill(texts.value.marquee).join(' ') + ' ')

// Deterministische "random" waarden zodat druppels niet verspringen bij elke klik
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}
function makeDrops(emoji: string[], amount: number, salt: number) {
  return Array.from({ length: amount }, (_, i) => ({
    left: `${rand(i, 1 + salt) * 100}%`,
    duration: `${3 + rand(i, 2 + salt) * 5}s`,
    delay: `${-rand(i, 3 + salt) * 8}s`,
    size: `${1 + rand(i, 4 + salt) * 1.5}rem`,
    emoji: emoji[Math.floor(rand(i, 5 + salt) * emoji.length)]
  }))
}
const drops = computed(() => {
  const out = has('rain')
    ? makeDrops(activeTopic.value.emoji, Math.max(0, Math.min((count.value - 12) * 2, intensity.value.rainMax)), 0)
    : []
  // Eigen regen: vaste hoeveelheid, begrensd door "Hoe erg"
  fx.value.rain.forEach((set, n) => out.push(...makeDrops(set, Math.min(30, intensity.value.rainMax), (n + 1) * 10)))
  return out
})
</script>

<template>
  <UApp>
    <!--
      Alles hierbinnen mag vervloekt worden (draaien, spiegelen, filters).
      De tabbladen en de bedieningsbalk staan er bewust buiten, zodat ze altijd klikbaar blijven.
    -->
    <div
      class="relative min-h-screen overflow-hidden pb-32 transition-colors duration-700"
      :class="[rootClasses, { 'pt-14': topics.length > 1 }]"
      :style="rootStyle"
    >
      <div :style="fx.filters.length ? { filter: fx.filters.join(' ') } : undefined">
        <!-- Lichtkrant -->
        <div
          v-if="has('marquee')"
          class="marquee bg-yellow-300 text-black font-black py-1 overflow-hidden whitespace-nowrap"
        >
          <span>{{ marqueeText }}</span>
        </div>

        <!-- Gehackt -->
        <template v-if="has('hacked')">
          <div class="hacked-banner relative z-20 bg-black py-2 font-mono text-sm font-bold text-green-400">
            {{ texts.hackBanner }}
          </div>
          <div class="scanlines pointer-events-none fixed inset-0 z-30" />
        </template>

        <!-- Emoji-regen -->
        <div v-if="drops.length" class="pointer-events-none absolute inset-0 overflow-hidden">
          <span
            v-for="(d, i) in drops"
            :key="i"
            class="drop absolute -top-10"
            :style="{ left: d.left, animationDuration: d.duration, animationDelay: d.delay, fontSize: d.size }"
            >{{ d.emoji }}</span
          >
        </div>

        <div v-if="has('nice')" class="nice absolute top-16 right-8 text-4xl font-black text-pink-500">nice</div>

        <!-- Zwevende teksten van eigen vloeken -->
        <div
          v-for="(f, i) in fx.floats"
          :key="`float-${i}`"
          class="pointer-events-none absolute z-20 max-w-[80vw] font-black"
          :class="floatClasses[f.position]"
          :style="{ fontSize: `${f.size}rem` }"
        >
          <span class="inline-block" :style="{ animation: floatAnimation(f) }">{{ f.text }}</span>
        </div>

        <div
          :class="{ 'curse-ascend': has('ascend') }"
          :style="has('ascend') ? { animationDuration: `${intensity.ascendSeconds}s` } : undefined"
        >
          <div :style="animStyle('page')">
            <main
              class="relative z-10 mx-auto flex max-w-2xl flex-col items-center gap-8 px-6 py-10 text-center"
              :class="{ 'curse-wobble': has('wobble') }"
            >
              <div :style="animStyle('title')">
                <h1 class="text-4xl font-bold" :class="{ 'curse-flip': has('flip') }">
                  {{ titleText }}
                </h1>
                <p class="mt-2 text-muted" :class="{ 'curse-mirror': has('mirror') }">
                  {{ subtitleText }}
                </p>
              </div>

              <div :style="animStyle('counter')">
                <div
                  class="counter font-black tabular-nums leading-none transition-transform duration-500"
                  :class="{ 'curse-glitch': has('glitch') }"
                  :style="counterStyle"
                >
                  {{ display }}
                </div>
              </div>

              <div :style="animStyle('button')">
                <div :class="{ 'curse-jitter': has('jitter') }">
                  <UButton
                    size="xl"
                    color="primary"
                    :icon="activeTopic.icon"
                    class="px-8 py-4 text-xl"
                    @click="increment()"
                  >
                    {{ buttonLabel }}
                  </UButton>
                </div>
              </div>

              <div class="w-full max-w-sm space-y-2">
                <p v-if="safeMode" class="text-sm text-muted">
                  <UIcon name="i-lucide-shield-check" class="align-middle text-success" />
                  Kantoorveilige modus: vloeken staan uit
                </p>
                <template v-else-if="next">
                  <p class="text-sm text-muted">Volgende vloek bij {{ next.at }}</p>
                  <UProgress :model-value="progressToNext" color="error" />
                </template>
                <p v-else-if="unlocked.length" class="text-sm font-bold text-error">Er is geen redding meer.</p>
              </div>

              <div v-if="unlocked.length" class="flex flex-wrap justify-center gap-2">
                <UBadge v-for="c in unlocked" :key="c.key" color="error" variant="subtle" icon="i-lucide-skull">
                  {{ c.name }}
                </UBadge>
              </div>

              <p v-if="shortcutsOn" class="text-xs text-dimmed">
                Tip: spatiebalk of <UKbd>A</UKbd> telt bij dit onderwerp<template v-if="topics.length > 1">
                  , <UKbd>1</UKbd>–<UKbd>{{ lastShortcut }}</UKbd> direct bij een onderwerp
                </template>
              </p>
            </main>
          </div>
        </div>
      </div>
    </div>

    <!-- Vaste balk bovenaan: onderwerpen (buiten de vloeken) -->
    <header
      v-if="topics.length > 1"
      class="fixed inset-x-0 top-0 z-40 border-b border-default bg-default/85 px-3 py-2 backdrop-blur"
    >
      <UTabs
        v-model="activeId"
        :items="tabItems"
        :content="false"
        variant="pill"
        size="sm"
        class="w-full"
        :ui="{ list: 'mx-auto w-fit max-w-full overflow-x-auto overflow-y-hidden', trigger: 'flex-none' }"
      />
    </header>

    <!-- Vaste balk onderaan: bediening (buiten de vloeken) -->
    <footer class="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 p-3">
      <button
        v-if="meeting.active.value"
        type="button"
        class="pointer-events-auto flex max-w-[min(36rem,calc(100vw-1.5rem))] items-center gap-2 rounded-full border border-default bg-default/90 px-3 py-1 text-sm shadow backdrop-blur"
        @click="meetingOpen = true"
      >
        <span class="size-2 shrink-0 animate-pulse rounded-full bg-error" />
        <span class="truncate font-medium">{{ meeting.active.value.name }}</span>
        <span class="tabular-nums text-muted">{{ meetingClock }}</span>
        <span v-if="meetingTally" class="truncate text-muted">· {{ meetingTally }}</span>
      </button>

      <div
        v-if="mic.listening.value || mic.error.value"
        class="pointer-events-auto max-w-[min(36rem,calc(100vw-1.5rem))] rounded-lg border border-default bg-default/90 px-3 py-1.5 text-center shadow backdrop-blur"
      >
        <p v-if="mic.error.value" class="text-sm text-error">
          {{ mic.error.value }}
        </p>
        <template v-else>
          <p class="truncate text-sm italic text-muted">
            {{ mic.transcript.value || '…' }}
          </p>
          <p class="text-xs text-dimmed">
            Luistert naar alle onderwerpen · spraak gaat via je browser naar Google/Microsoft
          </p>
        </template>
      </div>

      <div
        class="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-xl border border-default bg-default/90 p-1.5 shadow-lg backdrop-blur"
      >
        <UTooltip
          :text="
            mic.supported.value
              ? 'Taal en woorden: Instellingen → Microfoon'
              : 'Werkt niet in deze browser, gebruik Chrome, Edge of Safari'
          "
        >
          <UButton
            :icon="mic.listening.value ? 'i-lucide-mic' : 'i-lucide-mic-off'"
            :color="mic.listening.value ? 'error' : 'neutral'"
            :variant="mic.listening.value ? 'solid' : 'ghost'"
            :disabled="!mic.supported.value"
            :class="{ 'mic-live': mic.listening.value }"
            @click="mic.toggle()"
          >
            {{ mic.listening.value ? 'Luistert…' : 'Luisteren' }}
          </UButton>
        </UTooltip>
        <USeparator orientation="vertical" class="h-6" />
        <UButton variant="ghost" color="neutral" icon="i-lucide-undo-2" @click="undo"> -1 </UButton>
        <UButton variant="ghost" color="neutral" icon="i-lucide-rotate-ccw" @click="reset"> Reset </UButton>
        <UButton variant="ghost" color="neutral" icon="i-lucide-qr-code" @click="transferOpen = true">
          Overzetten
        </UButton>
        <UTooltip :text="safeMode ? 'Vloeken weer aan' : 'Kantoorveilige modus'">
          <UButton
            variant="ghost"
            :color="safeMode ? 'success' : 'neutral'"
            :icon="safeMode ? 'i-lucide-shield-check' : 'i-lucide-shield'"
            :aria-label="safeMode ? 'Vloeken weer aan' : 'Kantoorveilige modus'"
            @click="settings.safeMode = !settings.safeMode"
          />
        </UTooltip>
        <UTooltip :text="sound.enabled.value ? 'Geluid uit' : 'Geluid aan'">
          <UButton
            variant="ghost"
            color="neutral"
            :icon="sound.enabled.value ? 'i-lucide-volume-2' : 'i-lucide-volume-x'"
            :aria-label="sound.enabled.value ? 'Geluid uit' : 'Geluid aan'"
            :aria-pressed="sound.enabled.value"
            @click="sound.enabled.value = !sound.enabled.value"
          />
        </UTooltip>
        <UTooltip :text="meeting.active.value ? 'Meeting stoppen of bekijken' : 'Meeting-modus'">
          <UButton
            :variant="meeting.active.value ? 'soft' : 'ghost'"
            :color="meeting.active.value ? 'error' : 'neutral'"
            icon="i-lucide-timer"
            aria-label="Meeting-modus"
            @click="meetingOpen = true"
          >
            <span v-if="meeting.active.value" class="tabular-nums">{{ meetingClock }}</span>
          </UButton>
        </UTooltip>
        <UTooltip text="Buzzword-bingo">
          <UButton
            variant="ghost"
            color="neutral"
            icon="i-lucide-grid-3x3"
            aria-label="Buzzword-bingo"
            @click="bingoOpen = true"
          />
        </UTooltip>
        <UTooltip text="Trofeeënkast">
          <UButton
            variant="ghost"
            color="neutral"
            icon="i-lucide-trophy"
            aria-label="Trofeeën"
            @click="trophiesOpen = true"
          >
            <span class="tabular-nums">{{ trophies.points.value }}</span>
          </UButton>
        </UTooltip>
        <UTooltip text="Instellingen">
          <UButton
            variant="ghost"
            color="neutral"
            icon="i-lucide-settings"
            aria-label="Instellingen"
            @click="settingsOpen = true"
          />
        </UTooltip>
      </div>
    </footer>

    <TransferModal v-model:open="transferOpen" />
    <SettingsPanel v-model:open="settingsOpen" />
    <TrophyCabinet v-model:open="trophiesOpen" />
    <BingoCard v-model:open="bingoOpen" />
    <MeetingPanel v-model:open="meetingOpen" />
    <BingoConfetti />
    <AchievementPopup />
  </UApp>
</template>

<style>
.curse-comic,
.curse-comic * {
  font-family: 'Comic Sans MS', 'Comic Neue', 'Chalkboard SE', cursive !important;
}

.curse-puke {
  background: linear-gradient(135deg, #9acd32, #c6e05a 40%, #8b8000 100%);
  color: #2b1d00;
}

.curse-disco {
  animation: disco 3s linear infinite;
}
@keyframes disco {
  to {
    filter: hue-rotate(360deg);
  }
}

.marquee span {
  display: inline-block;
  padding-left: 100%;
  animation: marquee 12s linear infinite;
}
@keyframes marquee {
  to {
    transform: translateX(-100%);
  }
}

.drop {
  animation-name: fall;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
}
@keyframes fall {
  to {
    transform: translateY(110vh) rotate(720deg);
  }
}

.curse-jitter {
  animation: jitter 0.15s steps(2) infinite;
}
@keyframes jitter {
  0% {
    transform: translate(0, 0) rotate(0);
  }
  25% {
    transform: translate(2px, -1px) rotate(1deg);
  }
  50% {
    transform: translate(-2px, 1px) rotate(-1deg);
  }
  75% {
    transform: translate(1px, 2px) rotate(0.5deg);
  }
}

.curse-wobble {
  animation: wobble 4s ease-in-out infinite;
}
@keyframes wobble {
  0%,
  100% {
    transform: rotate(-1.5deg) skewX(-2deg);
  }
  50% {
    transform: rotate(1.5deg) skewX(2deg);
  }
}

.curse-mirror {
  transform: scaleX(-1);
}

.curse-flip {
  transform: rotate(180deg);
}

.curse-glitch {
  text-shadow:
    -4px 0 rgb(255 0 80 / 0.8),
    4px 0 rgb(0 220 255 / 0.8);
  animation: glitch 1.2s steps(1) infinite;
}
@keyframes glitch {
  0%,
  100% {
    text-shadow:
      -4px 0 rgb(255 0 80 / 0.8),
      4px 0 rgb(0 220 255 / 0.8);
  }
  50% {
    text-shadow:
      4px 2px rgb(255 0 80 / 0.8),
      -4px -2px rgb(0 220 255 / 0.8);
  }
}

.curse-hacked {
  background: #050a05;
  color: #4ade80;
}
.curse-hacked .counter {
  font-family: ui-monospace, 'Courier New', monospace !important;
  color: #22c55e;
}

.hacked-banner {
  text-align: center;
  animation: blink 0.8s steps(1) infinite;
}
@keyframes blink {
  50% {
    color: #ef4444;
  }
}

.scanlines {
  background: repeating-linear-gradient(to bottom, rgb(0 255 70 / 0.06) 0 2px, transparent 2px 4px);
  animation: flicker 0.2s steps(2) infinite;
}
@keyframes flicker {
  50% {
    opacity: 0.6;
  }
}

/* Animaties voor eigen vloeken */
@keyframes custom-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes custom-bounce {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-25%);
  }
}
@keyframes custom-shake {
  0%,
  100% {
    transform: translate(0, 0) rotate(0);
  }
  25% {
    transform: translate(-4px, 2px) rotate(-2deg);
  }
  50% {
    transform: translate(4px, -2px) rotate(2deg);
  }
  75% {
    transform: translate(-2px, -3px) rotate(-1deg);
  }
}
@keyframes custom-pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.25);
  }
}
@keyframes custom-sway {
  0%,
  100% {
    transform: translateX(-12%) rotate(-4deg);
  }
  50% {
    transform: translateX(12%) rotate(4deg);
  }
}
@keyframes custom-flip {
  0%,
  100% {
    transform: perspective(600px) rotateX(0);
  }
  50% {
    transform: perspective(600px) rotateX(180deg);
  }
}

.tab-flash {
  animation: tab-flash 0.4s ease-in-out 3;
}
@keyframes tab-flash {
  50% {
    transform: scale(1.35);
  }
}

.mic-live {
  animation: mic-pulse 1.5s ease-out infinite;
}
@keyframes mic-pulse {
  0% {
    box-shadow: 0 0 0 0 rgb(239 68 68 / 0.6);
  }
  100% {
    box-shadow: 0 0 0 14px rgb(239 68 68 / 0);
  }
}

.nice {
  animation: nice 1s ease-in-out infinite alternate;
}
@keyframes nice {
  to {
    transform: scale(1.3) rotate(-10deg);
  }
}

.curse-ascend {
  animation: ascend 40s linear infinite;
}
@keyframes ascend {
  to {
    transform: rotate(360deg);
  }
}
</style>
