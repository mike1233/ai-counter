<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })

const {
  settings,
  resolved,
  addTopic,
  removeTopic,
  moveTopic,
  setTopicName,
  setTopicIcon,
  setTopicEmoji,
  resetTopic,
  resetTopics,
  addWord,
  removeWord,
  resetWords,
  setCurse,
  resetCurses,
  setText,
  setTextList,
  resetTexts,
  addCustomCurse,
  duplicateCustomCurse,
  removeCustomCurse,
  addEffect,
  removeEffect,
  setIntensity,
  setAppearance,
  resetIntensity,
  resetAppearance,
  resetMic,
  resetAll
} = useSettings()
const { activeId, setCount } = useCounter()
const colorMode = useColorMode()
const trophies = useAchievements()
const toast = useToast()

const tabs = [
  { label: 'Algemeen', icon: 'i-lucide-sliders-horizontal', slot: 'general' as const },
  { label: 'Onderwerpen', icon: 'i-lucide-layers', slot: 'topics' as const },
  { label: 'Vloeken', icon: 'i-lucide-skull', slot: 'curses' as const },
  { label: 'Eigen vloeken', icon: 'i-lucide-wand-sparkles', slot: 'custom' as const },
  { label: 'Microfoon', icon: 'i-lucide-mic', slot: 'mic' as const },
  { label: 'Teksten', icon: 'i-lucide-type', slot: 'texts' as const }
]

const topics = computed(() => resolved.value.topics)

// Welk onderwerp bewerk je in Vloeken / Microfoon / Teksten
const editId = ref('')
const editTopic = computed(() => topics.value.find(t => t.id === editId.value) ?? topics.value[0]!)
const topicOptions = computed(() => topics.value.map(t => ({ label: t.name, value: t.id, icon: t.icon })))

// ---------- Algemeen ----------
const sound = useSound()
const soundTests = [
  { label: 'Tellen', icon: 'i-lucide-plus', onSelect: () => sound.play('count') },
  { label: 'Microfoon', icon: 'i-lucide-mic', onSelect: () => sound.play('mic') },
  { label: 'Nieuwe vloek', icon: 'i-lucide-skull', onSelect: () => sound.play('curse') },
  { label: 'Trofee', icon: 'i-lucide-trophy', onSelect: () => sound.play('trophy') },
  { label: 'Bingo', icon: 'i-lucide-party-popper', onSelect: () => sound.play('bingo') }
]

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
  green: '#22c55e',
  emerald: '#10b981',
  teal: '#14b8a6',
  cyan: '#06b6d4',
  sky: '#0ea5e9',
  blue: '#3b82f6',
  indigo: '#6366f1',
  violet: '#8b5cf6',
  purple: '#a855f7',
  fuchsia: '#d946ef',
  pink: '#ec4899',
  rose: '#f43f5e',
  red: '#ef4444',
  orange: '#f97316',
  amber: '#f59e0b',
  yellow: '#eab308',
  lime: '#84cc16'
}

// ---------- Onderwerpen ----------
const newTopicName = ref('')

function submitTopic() {
  const id = addTopic(newTopicName.value)
  if (id) {
    newTopicName.value = ''
    editId.value = id
  }
}

function confirmRemoveTopic(topic: ResolvedTopic) {
  if (!confirm(`"${topic.name}" verwijderen? De teller van dit onderwerp gaat ook weg.`)) return
  removeTopic(topic.id)
  setCount(topic.id, 0)
  toast.add({ title: `${topic.name} verwijderd`, icon: 'i-lucide-trash-2', color: 'neutral', duration: 2000 })
}

function confirmResetTopics() {
  if (
    confirm(
      'Onderwerpen terug naar AI, Product owner en Backlog? Eigen onderwerpen en hun instellingen verdwijnen, tellers van AI/PO/Backlog blijven.'
    )
  ) {
    resetTopics()
  }
}

// Emoji bewerken als tekst, opslaan bij verlaten van het veld
const emojiDrafts = reactive<Record<string, string>>({})
function loadEmojiDrafts() {
  for (const t of topics.value) emojiDrafts[t.id] = t.emoji.join(' ')
}

// ---------- Vloeken ----------
// Rijen in vaste volgorde, zodat ze niet verspringen terwijl je een drempel typt
const curseRows = computed(() =>
  curseCatalog(settings.value.customCurses)
    .map(c => editTopic.value.curses.find(e => e.key === c.key)!)
    .filter(Boolean)
)
const cursesChanged = computed(() => Object.keys(editTopic.value.config.curses).length > 0)

function onThreshold(key: string, value: number | null | undefined) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1) {
    setCurse(editTopic.value.id, key, { at: Math.round(value) })
  }
}

const intensityFields: { key: keyof Intensity; label: string; unit: string }[] = [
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
  addWord(editTopic.value.id, newWord.value)
  newWord.value = ''
}
const wordsChanged = computed(() => editTopic.value.config.words !== undefined)

// Test tegen álle onderwerpen, zoals de microfoon ook doet
const testSentence = ref('')
const testResults = computed(() => {
  if (!testSentence.value.trim()) return null
  return topics.value
    .map(t => {
      const hits = countMentions(testSentence.value, t.words)
      return { name: t.name, hits: settings.value.mic.mode === 'utterance' ? Math.min(hits, 1) : hits }
    })
    .filter(r => r.hits > 0)
})

// ---------- Teksten ----------
const stringFields: { key: TextStringKey; label: string }[] = [
  { key: 'title', label: 'Titel' },
  { key: 'subtitle', label: 'Ondertitel' },
  { key: 'marquee', label: 'Lichtkrant' },
  { key: 'hackedTitle', label: 'Titel bij de trollenfabriek' },
  { key: 'hackedSubtitle', label: 'Ondertitel bij de trollenfabriek' },
  { key: 'hackBanner', label: 'Hack-banner' }
]
const listFields: { key: TextListKey; label: string; hint: string }[] = [
  { key: 'quotes', label: 'Citaten in de meldingen', hint: 'Eén per regel, er wordt er willekeurig één gekozen.' },
  { key: 'buttonLabels', label: 'Knopteksten', hint: 'Eén per regel. Elke 15 klikken de volgende.' },
  { key: 'trollQuotes', label: 'Trollen-berichten', hint: 'Eén per regel, vanaf de trollenfabriek.' },
  { key: 'trollNames', label: 'Trollen-namen', hint: 'Eén per regel, zonder @.' },
  {
    key: 'bingo',
    label: 'Bingowoorden',
    hint: 'Eén per regel. Een nieuwe kaart kiest er 24; te weinig wordt aangevuld met vergadertaal.'
  }
]

// Lijsten bewerken we als tekst; pas opslaan bij verlaten van het veld,
// anders verdwijnt een lege regel terwijl je nog aan het typen bent
const listDrafts = reactive<Record<TextListKey, string>>({
  quotes: '',
  buttonLabels: '',
  trollQuotes: '',
  trollNames: '',
  bingo: ''
})
let draftsFor = ''
function loadListDrafts() {
  draftsFor = editTopic.value.id
  for (const { key } of listFields) listDrafts[key] = (editTopic.value.config.texts[key] ?? []).join('\n')
}
function commitList(key: TextListKey) {
  if (draftsFor) setTextList(draftsFor, key, listDrafts[key].split('\n'))
}
function commitAllLists() {
  for (const { key } of listFields) commitList(key)
}

const textsChanged = computed(() => Object.keys(editTopic.value.config.texts).length > 0)

// Openen: beginnen bij het actieve onderwerp. Sluiten: openstaande lijsten opslaan.
watch(open, isOpen => {
  if (isOpen) {
    editId.value = activeId.value
    loadEmojiDrafts()
    loadListDrafts()
  } else {
    commitAllLists()
  }
})
// Ander onderwerp kiezen: eerst de lijsten van het vorige opslaan
watch(editId, () => {
  commitAllLists()
  loadListDrafts()
})
watch(() => editTopic.value.config.texts, loadListDrafts)
watch(() => topics.value.map(t => t.id + t.emoji.join('')).join(), loadEmojiDrafts)

// ---------- Eigen vloeken ----------
const preview = useCursePreview()
const openCurse = ref<string | null>(null) // welke kaart is uitgeklapt

const effectMenu = (curseId: string) =>
  effectTypes.map(t => ({
    label: t.label,
    icon: t.icon,
    onSelect: () => addEffect(curseId, t.value)
  }))
const effectInfo = (type: EffectType) => effectTypes.find(t => t.value === type)!

function createCurse() {
  const id = addCustomCurse()
  if (id) openCurse.value = id
}

function copyCurse(id: string) {
  const copy = duplicateCustomCurse(id)
  if (copy) openCurse.value = copy
}

function confirmRemoveCurse(c: CustomCurse) {
  if (!confirm(`Vloek "${c.name}" verwijderen? Hij verdwijnt bij alle onderwerpen.`)) return
  if (preview.value === c.id) preview.value = null
  removeCustomCurse(c.id)
}

function togglePreview(id: string) {
  preview.value = preview.value === id ? null : id
}

// Emoji-velden: als tekst bewerken, bij verlaten opknippen
function setRainEmoji(effect: Extract<CustomEffect, { type: 'rain' }>, value: string) {
  const emoji = splitEmoji(value)
  if (emoji.length) effect.emoji = emoji
}

// Paneel dicht = voorbeeld uit
watch(open, isOpen => {
  if (!isOpen) preview.value = null
})

function confirmClearTrophies() {
  if (
    confirm(
      'Alle trofeeën en de geschiedenis van tellingen wissen? Je tellers blijven staan. Trofeeën die je met je huidige standen al haalt, krijg je meteen terug.'
    )
  ) {
    trophies.clearAll()
    toast.add({ title: 'Trofeeën gewist', icon: 'i-lucide-trophy', color: 'neutral', duration: 2000 })
  }
}

function confirmResetAll() {
  if (confirm('Alle instellingen terug naar standaard, ook de onderwerpen? Tellers van AI/PO/Backlog blijven staan.'))
    resetAll()
}
</script>

<template>
  <USlideover
    v-model:open="open"
    title="Instellingen"
    description="Wordt bewaard in deze browser. Meenemen kan via Overzetten."
    :overlay="!preview"
    :ui="{ content: 'max-w-2xl' }"
  >
    <template #body>
      <!-- Tabbladen op hun eigen breedte (niet afkappen); te smal = horizontaal scrollen -->
      <UTabs
        :items="tabs"
        variant="link"
        class="w-full"
        :ui="{ list: 'mb-4 overflow-x-auto overflow-y-hidden', trigger: 'flex-none' }"
      >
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
                description="Spatie of A telt bij het actieve onderwerp, 1–9 direct bij een onderwerp."
              />
              <UFormField label="Meldingen">
                <USelect v-model="settings.behavior.toasts" :items="toastOptions" class="w-full" />
              </UFormField>
              <USwitch
                v-model="settings.behavior.achievementPopups"
                label="Trofee-meldingen"
                description="Laat een melding in beeld schuiven als je een trofee haalt."
              />
              <USwitch
                v-model="sound.enabled.value"
                label="Geluidseffecten"
                description="Piepjes bij tellen, een treurige trombone bij een nieuwe vloek, een toeter bij bingo."
              />
              <UFormField
                v-if="settings.behavior.sound"
                :label="`Volume: ${Math.round(settings.behavior.volume * 100)}%`"
              >
                <div class="flex items-center gap-3">
                  <USlider v-model="settings.behavior.volume" :min="0" :max="1" :step="0.05" class="flex-1" />
                  <UDropdownMenu :items="soundTests">
                    <UButton size="xs" color="neutral" variant="soft" icon="i-lucide-play"> Proberen </UButton>
                  </UDropdownMenu>
                </div>
              </UFormField>
              <UButton icon="i-lucide-trophy" color="error" variant="soft" size="sm" @click="confirmClearTrophies">
                Trofeeën wissen
              </UButton>
            </section>

            <USeparator />

            <section class="space-y-4">
              <div class="flex items-center justify-between">
                <h3 class="font-semibold">Uiterlijk</h3>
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
                  @update:model-value="v => setAppearance('counterScale', Number(v))"
                />
              </UFormField>
            </section>
          </div>
        </template>

        <!-- ================= Onderwerpen ================= -->
        <template #topics>
          <div class="space-y-6">
            <div class="flex items-start justify-between gap-2">
              <p class="text-sm text-muted">
                Elk onderwerp heeft een eigen teller, tabblad, woorden, teksten en vloeken. Volgorde = sneltoets 1–{{
                  MAX_TOPICS
                }}.
              </p>
              <UButton size="xs" variant="ghost" color="neutral" icon="i-lucide-rotate-ccw" @click="confirmResetTopics">
                Standaard
              </UButton>
            </div>

            <ul class="space-y-3">
              <li v-for="(t, i) in topics" :key="t.id" class="space-y-2 rounded-lg border border-default p-3">
                <div class="flex items-center gap-2">
                  <UKbd>{{ i + 1 }}</UKbd>
                  <UPopover :content="{ align: 'start' }">
                    <UButton
                      :icon="t.icon"
                      color="neutral"
                      variant="outline"
                      trailing-icon="i-lucide-chevron-down"
                      aria-label="Icoon kiezen"
                    />
                    <template #content="{ close }">
                      <div class="grid grid-cols-6 gap-1 p-2">
                        <UTooltip v-for="icon in topicIcons" :key="icon" :text="icon.replace('i-lucide-', '')">
                          <UButton
                            :icon="icon"
                            :color="t.icon === icon ? 'primary' : 'neutral'"
                            :variant="t.icon === icon ? 'soft' : 'ghost'"
                            size="lg"
                            square
                            :aria-label="icon.replace('i-lucide-', '')"
                            @click="
                              setTopicIcon(t.id, icon);
                              close()
                            "
                          />
                        </UTooltip>
                      </div>
                    </template>
                  </UPopover>
                  <UInput
                    :model-value="t.name"
                    class="flex-1"
                    aria-label="Naam"
                    autocomplete="off"
                    @update:model-value="v => setTopicName(t.id, String(v ?? ''))"
                  />
                  <UFieldGroup>
                    <UButton
                      icon="i-lucide-chevron-up"
                      color="neutral"
                      variant="outline"
                      size="sm"
                      :disabled="i === 0"
                      aria-label="Omhoog"
                      @click="moveTopic(t.id, -1)"
                    />
                    <UButton
                      icon="i-lucide-chevron-down"
                      color="neutral"
                      variant="outline"
                      size="sm"
                      :disabled="i === topics.length - 1"
                      aria-label="Omlaag"
                      @click="moveTopic(t.id, 1)"
                    />
                  </UFieldGroup>
                </div>
                <div class="flex items-center gap-2">
                  <UInput
                    v-model="emojiDrafts[t.id]"
                    class="flex-1"
                    placeholder="Emoji voor de regen"
                    aria-label="Emoji"
                    autocomplete="off"
                    @blur="setTopicEmoji(t.id, emojiDrafts[t.id] ?? '')"
                    @keydown.enter="setTopicEmoji(t.id, emojiDrafts[t.id] ?? '')"
                  />
                  <UTooltip text="Terug naar standaard">
                    <UButton
                      icon="i-lucide-rotate-ccw"
                      color="neutral"
                      variant="ghost"
                      size="sm"
                      aria-label="Terug naar standaard"
                      @click="resetTopic(t.id)"
                    />
                  </UTooltip>
                  <UTooltip text="Verwijderen">
                    <UButton
                      icon="i-lucide-trash-2"
                      color="error"
                      variant="ghost"
                      size="sm"
                      aria-label="Verwijderen"
                      :disabled="topics.length <= 1"
                      @click="confirmRemoveTopic(t)"
                    />
                  </UTooltip>
                </div>
              </li>
            </ul>

            <form v-if="topics.length < MAX_TOPICS" class="flex gap-2" @submit.prevent="submitTopic">
              <UInput
                v-model="newTopicName"
                placeholder="Nieuw onderwerp, bijv. Meetings"
                class="flex-1"
                autocomplete="off"
              />
              <UButton type="submit" icon="i-lucide-plus" :disabled="!newTopicName.trim()"> Toevoegen </UButton>
            </form>
            <p v-else class="text-sm text-muted">Maximaal {{ MAX_TOPICS }} onderwerpen.</p>
          </div>
        </template>

        <!-- ================= Vloeken ================= -->
        <template #curses>
          <div class="space-y-8">
            <section class="space-y-3">
              <UFormField label="Onderwerp">
                <USelect v-model="editId" :items="topicOptions" :icon="editTopic.icon" class="w-full" />
              </UFormField>

              <div class="flex items-start justify-between gap-2">
                <p class="text-sm text-muted">Aan/uit en vanaf welke stand, voor {{ editTopic.name }}.</p>
                <UButton
                  v-if="cursesChanged"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  icon="i-lucide-rotate-ccw"
                  @click="resetCurses(editTopic.id)"
                >
                  Standaard
                </UButton>
              </div>

              <ul class="divide-y divide-default">
                <li v-for="c in curseRows" :key="c.key" class="flex items-center gap-3 py-2">
                  <USwitch
                    :model-value="c.enabled"
                    :aria-label="c.name"
                    @update:model-value="(v: boolean) => setCurse(editTopic.id, c.key, { enabled: v })"
                  />
                  <div class="min-w-0 flex-1">
                    <div
                      class="flex items-center gap-1.5 truncate text-sm"
                      :class="{ 'text-dimmed line-through': !c.enabled }"
                    >
                      {{ c.name }}
                      <UBadge v-if="c.custom" size="sm" variant="subtle" color="primary"> eigen </UBadge>
                    </div>
                    <div v-if="c.at !== c.defaultAt" class="text-xs text-muted">standaard: {{ c.defaultAt }}</div>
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
                <div>
                  <h3 class="font-semibold">Hoe erg</h3>
                  <p class="text-xs text-muted">Geldt voor alle onderwerpen.</p>
                </div>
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
                  @update:model-value="v => setIntensity(f.key, Number(v))"
                />
              </UFormField>
            </section>
          </div>
        </template>

        <!-- ================= Eigen vloeken ================= -->
        <template #custom>
          <div class="space-y-4">
            <p class="text-sm text-muted">
              Bouw je eigen vloek uit effecten. Hij komt bij alle onderwerpen op de vloekenladder; aan/uit en drempel
              per onderwerp stel je in onder <strong>Vloeken</strong>.
            </p>

            <div
              v-for="c in settings.customCurses"
              :key="c.id"
              class="rounded-lg border p-3"
              :class="preview === c.id ? 'border-primary' : 'border-default'"
            >
              <!-- Kop -->
              <div class="flex items-center gap-2">
                <UButton
                  :icon="openCurse === c.id ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  :aria-label="openCurse === c.id ? 'Inklappen' : 'Uitklappen'"
                  @click="openCurse = openCurse === c.id ? null : c.id"
                />
                <UInput v-model="c.name" :maxlength="40" class="flex-1" aria-label="Naam" autocomplete="off" />
                <UTooltip :text="preview === c.id ? 'Voorbeeld uit' : 'Voorbeeld op de pagina'">
                  <UButton
                    :icon="preview === c.id ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                    :color="preview === c.id ? 'primary' : 'neutral'"
                    :variant="preview === c.id ? 'soft' : 'ghost'"
                    size="sm"
                    aria-label="Voorbeeld"
                    @click="togglePreview(c.id)"
                  />
                </UTooltip>
                <UTooltip text="Dupliceren">
                  <UButton
                    icon="i-lucide-copy"
                    color="neutral"
                    variant="ghost"
                    size="sm"
                    aria-label="Dupliceren"
                    @click="copyCurse(c.id)"
                  />
                </UTooltip>
                <UTooltip text="Verwijderen">
                  <UButton
                    icon="i-lucide-trash-2"
                    color="error"
                    variant="ghost"
                    size="sm"
                    aria-label="Verwijderen"
                    @click="confirmRemoveCurse(c)"
                  />
                </UTooltip>
              </div>

              <!-- Inhoud -->
              <div v-if="openCurse === c.id" class="mt-3 space-y-4">
                <UFormField label="Standaard vanaf stand" help="Per onderwerp aan te passen onder Vloeken.">
                  <UInputNumber v-model="c.at" :min="1" :max="9999" class="w-32" />
                </UFormField>

                <div v-for="(e, i) in c.effects" :key="i" class="space-y-3 rounded-md bg-elevated/60 p-3">
                  <div class="flex items-center justify-between">
                    <span class="flex items-center gap-1.5 text-sm font-medium">
                      <UIcon :name="effectInfo(e.type).icon" class="size-4" />
                      {{ effectInfo(e.type).label }}
                    </span>
                    <UButton
                      icon="i-lucide-x"
                      color="neutral"
                      variant="ghost"
                      size="xs"
                      aria-label="Effect weghalen"
                      @click="removeEffect(c.id, i)"
                    />
                  </div>

                  <!-- Filter -->
                  <template v-if="e.type === 'filter'">
                    <USelect v-model="e.filter" :items="[...filterKinds]" class="w-full" />
                    <UFormField :label="`Sterkte: ${Math.round(e.amount * 100)}%`">
                      <USlider v-model="e.amount" :min="0.05" :max="1" :step="0.05" />
                    </UFormField>
                  </template>

                  <!-- Achtergrond -->
                  <template v-else-if="e.type === 'background'">
                    <div class="flex flex-wrap items-center gap-3">
                      <label class="flex items-center gap-2 text-sm">
                        <input
                          v-model="e.color1"
                          type="color"
                          class="size-8 cursor-pointer rounded border border-default bg-transparent"
                        />
                        Kleur
                      </label>
                      <UCheckbox v-model="e.gradient" label="Verloop" />
                      <label v-if="e.gradient" class="flex items-center gap-2 text-sm">
                        <input
                          v-model="e.color2"
                          type="color"
                          class="size-8 cursor-pointer rounded border border-default bg-transparent"
                        />
                        Tweede kleur
                      </label>
                    </div>
                  </template>

                  <!-- Lettertype -->
                  <template v-else-if="e.type === 'font'">
                    <USelect v-model="e.font" :items="[...fontKinds]" class="w-full" />
                  </template>

                  <!-- Animatie -->
                  <template v-else-if="e.type === 'animation'">
                    <div class="grid grid-cols-2 gap-2">
                      <UFormField label="Wat">
                        <USelect v-model="e.target" :items="[...animationTargets]" class="w-full" />
                      </UFormField>
                      <UFormField label="Hoe">
                        <USelect v-model="e.animation" :items="[...animationKinds]" class="w-full" />
                      </UFormField>
                    </div>
                    <UFormField :label="`Snelheid: ${e.seconds}s per keer`">
                      <USlider v-model="e.seconds" :min="0.2" :max="10" :step="0.1" />
                    </UFormField>
                  </template>

                  <!-- Zwevende tekst -->
                  <template v-else-if="e.type === 'float'">
                    <UInput
                      v-model="e.text"
                      :maxlength="MAX_FLOAT_TEXT"
                      placeholder="Tekst of emoji"
                      class="w-full"
                      autocomplete="off"
                    />
                    <div class="grid grid-cols-2 gap-2">
                      <UFormField label="Plek">
                        <USelect v-model="e.position" :items="[...floatPositions]" class="w-full" />
                      </UFormField>
                      <UFormField label="Beweging">
                        <USelect v-model="e.animation" :items="[...floatAnimations]" class="w-full" />
                      </UFormField>
                    </div>
                    <UFormField :label="`Grootte: ${e.size}`">
                      <USlider v-model="e.size" :min="0.5" :max="8" :step="0.5" />
                    </UFormField>
                  </template>

                  <!-- Emoji-regen -->
                  <template v-else-if="e.type === 'rain'">
                    <UInput
                      :model-value="e.emoji.join(' ')"
                      placeholder="Emoji, bijv. 🔥 💀 😱"
                      class="w-full"
                      autocomplete="off"
                      @blur="(ev: FocusEvent) => setRainEmoji(e, (ev.target as HTMLInputElement).value)"
                    />
                  </template>

                  <!-- Tekst vervangen -->
                  <template v-else-if="e.type === 'text'">
                    <UFormField label="Welke tekst">
                      <USelect v-model="e.target" :items="[...textTargets]" class="w-full" />
                    </UFormField>
                    <UInput
                      v-model="e.text"
                      :maxlength="MAX_REPLACE_TEXT"
                      placeholder="Nieuwe tekst"
                      class="w-full"
                      autocomplete="off"
                    />
                  </template>
                </div>

                <UDropdownMenu v-if="c.effects.length < MAX_EFFECTS" :items="effectMenu(c.id)">
                  <UButton icon="i-lucide-plus" variant="soft" size="sm"> Effect toevoegen </UButton>
                </UDropdownMenu>
                <p v-if="!c.effects.length" class="text-sm text-warning">
                  Deze vloek doet nog niets: voeg een effect toe.
                </p>
              </div>
            </div>

            <UButton
              v-if="settings.customCurses.length < MAX_CUSTOM_CURSES"
              icon="i-lucide-wand-sparkles"
              block
              variant="outline"
              @click="createCurse"
            >
              Nieuwe vloek maken
            </UButton>
            <p v-else class="text-sm text-muted">Maximaal {{ MAX_CUSTOM_CURSES }} eigen vloeken.</p>
          </div>
        </template>

        <!-- ================= Microfoon ================= -->
        <template #mic>
          <div class="space-y-8">
            <section class="space-y-4">
              <div class="flex items-center justify-between">
                <p class="text-sm text-muted">De microfoon luistert naar de woorden van alle onderwerpen tegelijk.</p>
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
              <UFormField label="Woorden voor onderwerp">
                <USelect v-model="editId" :items="topicOptions" :icon="editTopic.icon" class="w-full" />
              </UFormField>

              <div class="flex items-center justify-between">
                <p class="text-sm text-muted">Klik op een woord om het weg te halen.</p>
                <UButton
                  v-if="wordsChanged"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  icon="i-lucide-rotate-ccw"
                  @click="resetWords(editTopic.id)"
                >
                  Standaard
                </UButton>
              </div>

              <div v-if="editTopic.words.length" class="flex flex-wrap gap-1.5">
                <UBadge
                  v-for="w in editTopic.words"
                  :key="w"
                  color="primary"
                  variant="soft"
                  class="cursor-pointer"
                  trailing-icon="i-lucide-x"
                  @click="removeWord(editTopic.id, w)"
                >
                  {{ w }}
                </UBadge>
              </div>
              <p v-else class="text-sm text-warning">
                Nog geen woorden: de microfoon telt niets voor {{ editTopic.name }}.
              </p>

              <form class="flex gap-2" @submit.prevent="submitWord">
                <UInput
                  v-model="newWord"
                  :placeholder="`Woord voor ${editTopic.name}`"
                  class="flex-1"
                  autocomplete="off"
                />
                <UButton type="submit" icon="i-lucide-plus" :disabled="!newWord.trim()"> Toevoegen </UButton>
              </form>
            </section>

            <section class="space-y-1">
              <UInput
                v-model="testSentence"
                placeholder="Test een zin…"
                icon="i-lucide-flask-conical"
                class="w-full"
                autocomplete="off"
              />
              <p v-if="testResults" class="text-sm" :class="testResults.length ? 'text-success' : 'text-muted'">
                <template v-if="!testResults.length"> ✗ Dit telt bij geen enkel onderwerp </template>
                <template v-else>
                  ✓ Telt bij {{ testResults.map(r => (r.hits > 1 ? `${r.name} (${r.hits}×)` : r.name)).join(', ') }}
                </template>
              </p>
            </section>
          </div>
        </template>

        <!-- ================= Teksten ================= -->
        <template #texts>
          <div class="space-y-6">
            <UFormField label="Onderwerp">
              <USelect v-model="editId" :items="topicOptions" :icon="editTopic.icon" class="w-full" />
            </UFormField>

            <div class="flex items-center justify-between">
              <p class="text-sm text-muted">Leeg laten = standaardtekst.</p>
              <UButton
                v-if="textsChanged"
                size="xs"
                variant="ghost"
                color="neutral"
                icon="i-lucide-rotate-ccw"
                @click="resetTexts(editTopic.id)"
              >
                Standaard
              </UButton>
            </div>

            <UFormField v-for="f in stringFields" :key="`${editTopic.id}-${f.key}`" :label="f.label">
              <UInput
                :model-value="editTopic.config.texts[f.key] ?? ''"
                :placeholder="editTopic.defaults.texts[f.key]"
                class="w-full"
                autocomplete="off"
                @update:model-value="v => setText(editTopic.id, f.key, String(v ?? ''))"
              />
            </UFormField>

            <UFormField v-for="f in listFields" :key="`${editTopic.id}-${f.key}`" :label="f.label" :help="f.hint">
              <UTextarea
                v-model="listDrafts[f.key]"
                :placeholder="editTopic.defaults.texts[f.key].join('\n')"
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
