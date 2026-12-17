<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })

const {
  settings, resolved, effectiveCurses,
  setCurse, addWord, removeWord, toggleBuiltInWord,
  setText, setTextList, setIntensity, setAppearance,
  resetCurses, resetTexts, resetIntensity, resetAppearance, resetMic, resetAll
} = useSettings()
const colorMode = useColorMode()

const tabs = [
  { label: 'Algemeen', icon: 'i-lucide-sliders-horizontal', slot: 'general' as const },
  { label: 'Vloeken', icon: 'i-lucide-skull', slot: 'curses' as const },
  { label: 'Microfoon', icon: 'i-lucide-mic', slot: 'mic' as const },
  { label: 'Teksten', icon: 'i-lucide-type', slot: 'texts' as const }
]

// ---------- Algemeen ----------
const toastOptions = [
  { label: 'Alle meldingen', value: 'all' },
  { label: 'Alleen nieuwe vloeken', value: 'curses' },
  { label: 'Geen meldingen', value: 'none' }
]
const colorModeOptions = [
  { label: 'Systeem', value: 'system', icon: 'i-lucide-monitor' },
  { label: 'Licht', value: 'light', icon: 'i-lucide-sun' },
  { label: 'Donker', value: 'dark', icon: 'i-lucide-moon' }
]
// Alleen voor de kleurbolletjes in dit paneel
const swatches: Record<PrimaryColor, string> = {
  green: '#22c55e', emerald: '#10b981', teal: '#14b8a6', cyan: '#06b6d4', sky: '#0ea5e9',
  blue: '#3b82f6', indigo: '#6366f1', violet: '#8b5cf6', purple: '#a855f7', fuchsia: '#d946ef',
  pink: '#ec4899', rose: '#f43f5e', red: '#ef4444', orange: '#f97316', amber: '#f59e0b',
  yellow: '#eab308', lime: '#84cc16'
}

// ---------- Vloeken ----------
// Rijen in vaste volgorde, zodat ze niet verspringen terwijl je een drempel typt
const rows = computed(() => curses.map(c => effectiveCurses.value.find(e => e.key === c.key)!))
const cursesChanged = computed(() => Object.keys(settings.value.curses).length > 0)

function onThreshold(key: CurseKey, value: number | null | undefined) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1) {
    setCurse(key, { at: Math.round(value) })
  }
}

const intensityFields: { key: keyof Intensity, label: string, unit: string }[] = [
  { key: 'rainMax', label: 'Maximaal aantal vallende emoji', unit: '' },
  { key: 'tiltMax', label: 'Maximale scheefstand van de teller', unit: '°' },
  { key: 'ascendSeconds', label: 'Ascensie: seconden per rondje', unit: 's' },
  { key: 'discoSeconds', label: 'Disco: seconden per kleurenrondje', unit: 's' }
]
const intensityChanged = computed(() => Object.keys(settings.value.intensity).length > 0)

// ---------- Microfoon ----------
const micModeOptions = [
  { label: 'Eén keer per uitspraak', value: 'utterance', description: '"AI hier, AI daar" in één zin telt als 1' },
  { label: 'Elke keer dat het woord valt', value: 'mention', description: '"AI hier, AI daar" telt als 2' }
]
const newWord = ref('')
function submitWord() {
  addWord(newWord.value)
  newWord.value = ''
}
const testSentence = ref('')
const testHits = computed(() =>
  testSentence.value.trim() ? countMentions(testSentence.value, resolved.value.micWords) : null
)

// ---------- Teksten ----------
const stringFields: { key: typeof textStringKeys[number], label: string }[] = [
  { key: 'title', label: 'Titel' },
  { key: 'subtitle', label: 'Ondertitel' },
  { key: 'marquee', label: 'Lichtkrant' },
  { key: 'hackedTitle', label: 'Titel bij de trollenfabriek' },
  { key: 'hackedSubtitle', label: 'Ondertitel bij de trollenfabriek' },
  { key: 'hackBanner', label: 'Hack-banner' }
]
const listFields: { key: typeof textListKeys[number], label: string, hint: string }[] = [
  { key: 'quotes', label: 'Citaten in de meldingen', hint: 'Eén per regel, er wordt er willekeurig één gekozen.' },
  { key: 'buttonLabels', label: 'Knopteksten', hint: 'Eén per regel. Elke 15 klikken de volgende.' },
  { key: 'trollQuotes', label: 'Trollen-berichten', hint: 'Eén per regel, vanaf de trollenfabriek.' },
  { key: 'trollNames', label: 'Trollen-namen', hint: 'Eén per regel, zonder @.' }
]

// Lijsten bewerken we als tekst; pas opslaan bij verlaten van het veld,
// anders verdwijnt een lege regel terwijl je nog aan het typen bent
const listDrafts = reactive<Record<typeof textListKeys[number], string>>({
  quotes: '', buttonLabels: '', trollQuotes: '', trollNames: ''
})
function loadDrafts() {
  for (const { key } of listFields) listDrafts[key] = (settings.value.texts[key] ?? []).join('\n')
}
watch(open, (isOpen) => {
  if (isOpen) loadDrafts()
  // Paneel dicht terwijl je nog in een lijst typte: toch opslaan
  else for (const { key } of listFields) commitList(key)
})
watch(() => settings.value.texts, loadDrafts)

function commitList(key: typeof textListKeys[number]) {
  setTextList(key, listDrafts[key].split('\n'))
}

const textsChanged = computed(() => Object.keys(settings.value.texts).length > 0)

function confirmResetAll() {
  if (confirm('Alle instellingen terug naar standaard? Je teller blijft staan.')) resetAll()
}
</script>

<template>
  <USlideover
    v-model:open="open"
    title="Instellingen"
    description="Wordt bewaard in deze browser. Meenemen kan via Overzetten."
    :ui="{ content: 'max-w-lg' }"
  >
    <template #body>
      <UTabs :items="tabs" variant="link" class="w-full" :ui="{ list: 'mb-4' }">
        <!-- ================= Algemeen ================= -->
        <template #general>
          <div class="space-y-8">
            <section class="space-y-4">
              <USwitch
                v-model="settings.safeMode"
                label="Kantoorveilige modus"
                description="Zet alle vloeken tijdelijk uit, bijvoorbeeld als je je scherm deelt. Tellen gaat gewoon door."
              />
              <USwitch
                v-model="settings.behavior.shortcuts"
                label="Sneltoetsen"
                description="Spatiebalk of A telt +1."
              />
              <UFormField label="Meldingen">
                <USelect v-model="settings.behavior.toasts" :items="toastOptions" class="w-full" />
              </UFormField>
            </section>

            <USeparator />

            <section class="space-y-4">
              <div class="flex items-center justify-between">
                <h3 class="font-semibold">
                  Uiterlijk
                </h3>
                <UButton
                  v-if="Object.keys(settings.appearance).length"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  icon="i-lucide-rotate-ccw"
                  @click="resetAppearance"
                >
                  Standaard
                </UButton>
              </div>

              <UFormField label="Thema">
                <UFieldGroup>
                  <UButton
                    v-for="o in colorModeOptions"
                    :key="o.value"
                    :icon="o.icon"
                    :variant="colorMode.preference === o.value ? 'solid' : 'outline'"
                    color="neutral"
                    @click="colorMode.preference = o.value"
                  >
                    {{ o.label }}
                  </UButton>
                </UFieldGroup>
              </UFormField>

              <UFormField label="Hoofdkleur">
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="c in primaryColors"
                    :key="c"
                    type="button"
                    class="size-7 rounded-full ring-offset-2 ring-offset-(--ui-bg) transition"
                    :class="resolved.appearance.primary === c ? 'ring-2 ring-(--ui-text)' : 'hover:scale-110'"
                    :style="{ backgroundColor: swatches[c] }"
                    :aria-label="c"
                    :title="c"
                    @click="setAppearance('primary', c)"
                  />
                </div>
              </UFormField>

              <UFormField :label="`Grootte van de teller: ${Math.round(resolved.appearance.counterScale * 100)}%`">
                <USlider
                  :model-value="resolved.appearance.counterScale"
                  :min="0.3"
                  :max="3"
                  :step="0.1"
                  @update:model-value="(v) => setAppearance('counterScale', Number(v))"
                />
              </UFormField>
            </section>
          </div>
        </template>

        <!-- ================= Vloeken ================= -->
        <template #curses>
          <div class="space-y-8">
            <section class="space-y-3">
              <div class="flex items-start justify-between gap-2">
                <p class="text-sm text-muted">
                  Aan/uit en vanaf welke stand.
                </p>
                <UButton
                  v-if="cursesChanged"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  icon="i-lucide-rotate-ccw"
                  @click="resetCurses"
                >
                  Standaard
                </UButton>
              </div>

              <ul class="divide-y divide-default">
                <li v-for="c in rows" :key="c.key" class="flex items-center gap-3 py-2">
                  <USwitch
                    :model-value="c.enabled"
                    :aria-label="c.name"
                    @update:model-value="(v: boolean) => setCurse(c.key, { enabled: v })"
                  />
                  <div class="min-w-0 flex-1">
                    <div class="truncate text-sm" :class="{ 'text-dimmed line-through': !c.enabled }">
                      {{ c.name }}
                    </div>
                    <div v-if="c.at !== c.defaultAt" class="text-xs text-muted">
                      standaard: {{ c.defaultAt }}
                    </div>
                  </div>
                  <UInputNumber
                    :model-value="c.at"
                    :min="1"
                    :max="9999"
                    :disabled="!c.enabled"
                    size="sm"
                    class="w-24"
                    @update:model-value="(v: number | null | undefined) => onThreshold(c.key, v)"
                  />
                </li>
              </ul>
            </section>

            <USeparator />

            <section class="space-y-4">
              <div class="flex items-center justify-between">
                <h3 class="font-semibold">
                  Hoe erg
                </h3>
                <UButton
                  v-if="intensityChanged"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  icon="i-lucide-rotate-ccw"
                  @click="resetIntensity"
                >
                  Standaard
                </UButton>
              </div>
              <UFormField
                v-for="f in intensityFields"
                :key="f.key"
                :label="`${f.label}: ${resolved.intensity[f.key]}${f.unit}`"
              >
                <USlider
                  :model-value="resolved.intensity[f.key]"
                  :min="intensityLimits[f.key].min"
                  :max="intensityLimits[f.key].max"
                  :step="intensityLimits[f.key].step"
                  @update:model-value="(v) => setIntensity(f.key, Number(v))"
                />
              </UFormField>
            </section>
          </div>
        </template>

        <!-- ================= Microfoon ================= -->
        <template #mic>
          <div class="space-y-8">
            <section class="space-y-4">
              <div class="flex items-center justify-between">
                <p class="text-sm text-muted">
                  Waar het luisteren op reageert en hoe het telt.
                </p>
                <UButton size="xs" variant="ghost" color="neutral" icon="i-lucide-rotate-ccw" @click="resetMic">
                  Standaard
                </UButton>
              </div>

              <UFormField label="Taal">
                <USelect v-model="settings.mic.language" :items="listenLanguages" class="w-full" />
              </UFormField>

              <URadioGroup v-model="settings.mic.mode" legend="Tellen" :items="micModeOptions" />
            </section>

            <USeparator />

            <section class="space-y-3">
              <h3 class="font-semibold">
                Standaardwoorden
              </h3>
              <div class="grid grid-cols-2 gap-2">
                <UCheckbox
                  v-for="b in builtInMicWords"
                  :key="b.word"
                  :model-value="!settings.mic.disabledWords.includes(b.word)"
                  :label="b.label"
                  @update:model-value="(v) => toggleBuiltInWord(b.word, v === true)"
                />
              </div>
            </section>

            <section class="space-y-3">
              <h3 class="font-semibold">
                Eigen woorden
              </h3>
              <div v-if="settings.mic.extraWords.length" class="flex flex-wrap gap-1.5">
                <UBadge
                  v-for="w in settings.mic.extraWords"
                  :key="w"
                  color="primary"
                  variant="soft"
                  class="cursor-pointer"
                  trailing-icon="i-lucide-x"
                  @click="removeWord(w)"
                >
                  {{ w }}
                </UBadge>
              </div>
              <form class="flex gap-2" @submit.prevent="submitWord">
                <UInput v-model="newWord" placeholder="Bijv. ChatGPT, Copilot, LLM" class="flex-1" autocomplete="off" />
                <UButton type="submit" icon="i-lucide-plus" :disabled="!newWord.trim()">
                  Toevoegen
                </UButton>
              </form>
            </section>

            <section class="space-y-1">
              <UInput v-model="testSentence" placeholder="Test een zin…" icon="i-lucide-flask-conical" class="w-full" autocomplete="off" />
              <p v-if="testHits !== null" class="text-sm" :class="testHits ? 'text-success' : 'text-muted'">
                <template v-if="!testHits">
                  ✗ Dit telt niet
                </template>
                <template v-else-if="settings.mic.mode === 'mention'">
                  ✓ Dit telt {{ testHits }}×
                </template>
                <template v-else>
                  ✓ Dit telt
                </template>
              </p>
            </section>
          </div>
        </template>

        <!-- ================= Teksten ================= -->
        <template #texts>
          <div class="space-y-6">
            <div class="flex items-center justify-between">
              <p class="text-sm text-muted">
                Leeg laten = standaardtekst.
              </p>
              <UButton
                v-if="textsChanged"
                size="xs"
                variant="ghost"
                color="neutral"
                icon="i-lucide-rotate-ccw"
                @click="resetTexts"
              >
                Standaard
              </UButton>
            </div>

            <UFormField v-for="f in stringFields" :key="f.key" :label="f.label">
              <UInput
                :model-value="settings.texts[f.key] ?? ''"
                :placeholder="defaultTexts[f.key]"
                class="w-full"
                autocomplete="off"
                @update:model-value="(v) => setText(f.key, String(v ?? ''))"
              />
            </UFormField>

            <UFormField v-for="f in listFields" :key="f.key" :label="f.label" :help="f.hint">
              <UTextarea
                v-model="listDrafts[f.key]"
                :placeholder="defaultTexts[f.key].join('\n')"
                :rows="4"
                autoresize
                :maxrows="12"
                class="w-full"
                @blur="commitList(f.key)"
              />
            </UFormField>
          </div>
        </template>
      </UTabs>
    </template>

    <template #footer>
      <UButton color="neutral" variant="ghost" icon="i-lucide-rotate-ccw" @click="confirmResetAll">
        Alles terug naar standaard
      </UButton>
    </template>
  </USlideover>
</template>
