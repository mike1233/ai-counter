<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })

const meeting = useMeeting()
const bingo = useBingo()
const { topics } = useCounter()
const toast = useToast()

const reportTopics = computed(() => topics.value.map(t => ({ id: t.id, name: t.name })))

// Klok die elke seconde tikt zolang het venster open is en er een meeting loopt
const now = ref(Date.now())
watchEffect(onCleanup => {
  if (!open.value || !meeting.active.value) return
  now.value = Date.now()
  const tick = setInterval(() => (now.value = Date.now()), 1000)
  onCleanup(() => clearInterval(tick))
})

// ---------- Starten ----------
const name = ref('')
const suggestions = ['Standup', 'Refinement', 'Sprint review', 'Retro', 'Weekstart', 'Sync']
const freshBingo = ref(false)

function start() {
  if (freshBingo.value) {
    for (const t of topics.value) if (bingo.cards.value[t.id]) bingo.newCard(t.id)
  }
  meeting.start(name.value)
  name.value = ''
  open.value = false
}

// ---------- Rapport ----------
// Welke meeting we bekijken: de lopende, een net afgeronde of een oude uit de lijst
const viewing = ref<Meeting | null>(null)
watch(open, isOpen => {
  // Een net afgerond rapport één keer vanzelf tonen
  if (isOpen) {
    viewing.value = meeting.lastReport.value
    meeting.lastReport.value = null
  }
})

function stop() {
  viewing.value = meeting.stop()
}

const shown = computed(() => meeting.active.value ?? viewing.value)
const stats = computed(() => (shown.value ? meetingStats(shown.value, reportTopics.value, now.value) : null))
const report = computed(() => (viewing.value ? meetingReport(viewing.value, reportTopics.value) : ''))

async function copyReport() {
  try {
    await navigator.clipboard.writeText(report.value)
    toast.add({ title: 'Rapport gekopieerd', icon: 'i-lucide-clipboard-check', color: 'success', duration: 2000 })
  } catch {
    toast.add({ title: 'Kopiëren lukte niet, selecteer de tekst zelf', icon: 'i-lucide-x', color: 'error' })
  }
}

const fmtDate = (t: number) =>
  new Date(t).toLocaleString('nl-NL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
const clock = (t: number) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })

function removeMeeting(m: Meeting) {
  if (confirm(`"${m.name}" van ${fmtDate(m.start)} verwijderen?`)) {
    meeting.remove(m.id)
    if (viewing.value?.id === m.id) viewing.value = null
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="meeting.active.value ? meeting.active.value.name : viewing ? viewing.name : 'Meeting-modus'"
    :description="
      meeting.active.value
        ? `Loopt sinds ${clock(meeting.active.value.start)}`
        : viewing
          ? fmtDate(viewing.start)
          : 'Tel per meeting en krijg na afloop een rapport om te delen.'
    "
    :ui="{ content: 'max-w-xl' }"
  >
    <template #body>
      <div class="space-y-5">
        <!-- Stand van de lopende of bekeken meeting -->
        <template v-if="shown && stats">
          <div class="grid grid-cols-3 gap-2 text-center">
            <div class="rounded-lg bg-elevated/60 p-3">
              <p class="text-2xl font-bold tabular-nums">{{ formatDuration(stats.durationMs) }}</p>
              <p class="text-xs text-muted">duur</p>
            </div>
            <div class="rounded-lg bg-elevated/60 p-3">
              <p class="text-2xl font-bold tabular-nums">{{ stats.total }}</p>
              <p class="text-xs text-muted">tellingen</p>
            </div>
            <div class="rounded-lg bg-elevated/60 p-3">
              <p class="text-2xl font-bold tabular-nums">{{ String(stats.perHour).replace('.', ',') }}</p>
              <p class="text-xs text-muted">per uur</p>
            </div>
          </div>

          <ul class="space-y-1.5">
            <li v-for="t in stats.perTopic" :key="t.id" class="flex items-center justify-between gap-3 text-sm">
              <span class="truncate">{{ t.name }}</span>
              <span class="font-semibold tabular-nums">{{ t.count }}×</span>
            </li>
          </ul>

          <p v-if="stats.busiest && stats.busiest.count > 1" class="text-sm text-muted">
            Drukste moment: {{ stats.busiest.count }}× binnen 2 minuten rond {{ clock(stats.busiest.at) }}
          </p>
          <p v-if="shown.bingos" class="text-sm text-muted">🎉 {{ shown.bingos }}× bingo</p>

          <!-- Rapport om te plakken -->
          <div v-if="!meeting.active.value && viewing" class="space-y-2">
            <pre class="rounded-lg border border-default bg-elevated/40 p-3 text-sm whitespace-pre-wrap select-all">{{
              report
            }}</pre>
            <div class="flex flex-wrap gap-2">
              <UButton icon="i-lucide-clipboard-copy" @click="copyReport"> Rapport kopiëren </UButton>
              <UButton color="neutral" variant="ghost" icon="i-lucide-arrow-left" @click="viewing = null">
                Alle meetings
              </UButton>
            </div>
          </div>
        </template>

        <!-- Nieuwe meeting starten -->
        <section v-if="!meeting.active.value && !viewing" class="space-y-3">
          <UFormField label="Naam van de meeting">
            <UInput
              v-model="name"
              placeholder="Standup"
              :maxlength="MAX_MEETING_NAME"
              class="w-full"
              @keydown.enter="start"
            />
          </UFormField>
          <div class="flex flex-wrap gap-1.5">
            <UButton v-for="s in suggestions" :key="s" size="xs" color="neutral" variant="soft" @click="name = s">
              {{ s }}
            </UButton>
          </div>
          <USwitch
            v-model="freshBingo"
            label="Nieuwe bingokaarten"
            description="Schud de bingokaarten die je al hebt."
          />
          <UButton icon="i-lucide-play" size="lg" block @click="start"> Start meeting </UButton>
        </section>

        <!-- Eerdere meetings -->
        <section v-if="!meeting.active.value && !viewing && meeting.past.value.length" class="space-y-2">
          <h3 class="text-sm font-semibold">Eerdere meetings</h3>
          <ul class="divide-y divide-default rounded-lg border border-default">
            <li v-for="m in meeting.past.value" :key="m.id" class="flex items-center gap-2 px-3 py-2">
              <button type="button" class="min-w-0 flex-1 text-left" @click="viewing = m">
                <p class="truncate text-sm font-medium">{{ m.name }}</p>
                <p class="text-xs text-muted">
                  {{ fmtDate(m.start) }} · {{ formatDuration(meetingDuration(m)) }} · {{ m.events.length }}×
                </p>
              </button>
              <UButton
                size="xs"
                color="neutral"
                variant="ghost"
                icon="i-lucide-trash-2"
                aria-label="Verwijderen"
                @click="removeMeeting(m)"
              />
            </li>
          </ul>
        </section>
      </div>
    </template>

    <template v-if="meeting.active.value" #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" @click="open = false"> Laat lopen </UButton>
        <UButton color="error" icon="i-lucide-square" @click="stop"> Stop en maak rapport </UButton>
      </div>
    </template>
  </UModal>
</template>
