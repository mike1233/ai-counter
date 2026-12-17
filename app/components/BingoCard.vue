<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })

const { activeTopic, topics } = useCounter()
const bingo = useBingo()

// Standaard de kaart van het actieve onderwerp; binnen de kaart te wisselen
const topicId = ref(activeTopic.value.id)
watch(open, isOpen => {
  if (isOpen) topicId.value = activeTopic.value.id
})
watch(topics, list => {
  if (!list.some(t => t.id === topicId.value)) topicId.value = list[0]!.id
})

const topic = computed(() => topics.value.find(t => t.id === topicId.value) ?? topics.value[0]!)
const topicItems = computed(() => topics.value.map(t => ({ label: t.name, value: t.id, icon: t.icon })))

// Kaart pas maken als je hem bekijkt
watch(
  [open, () => topic.value.id],
  ([isOpen, id]) => {
    if (isOpen) bingo.cardFor(id)
  },
  { immediate: true }
)
const card = computed(() => bingo.cards.value[topic.value.id] ?? null)
const inLine = computed(() => new Set(card.value ? completedLines(card.value).flat() : []))
const lineCount = computed(() => (card.value ? completedLines(card.value).length : 0))

function newCard() {
  if (card.value?.marked.length && !confirm('Nieuwe kaart? De aangekruiste vakjes verdwijnen.')) return
  bingo.newCard(topic.value.id)
}
</script>

<template>
  <UModal v-model:open="open" title="Buzzword-bingo" :ui="{ content: 'max-w-2xl' }">
    <template #body>
      <div v-if="card" class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <USelect v-model="topicId" :items="topicItems" :icon="topic.icon" class="min-w-44" />
          <p class="text-sm text-muted">
            {{ card.marked.length }}/24 aangekruist
            <template v-if="lineCount">
              · <span class="font-semibold text-warning">{{ lineCount }}× bingo</span>
            </template>
          </p>
        </div>

        <div class="grid grid-cols-5 gap-1.5" role="grid" aria-label="Bingokaart">
          <template v-for="(term, i) in card.cells" :key="i">
            <div
              v-if="i === FREE_CELL"
              class="flex aspect-square items-center justify-center rounded-lg bg-primary text-center text-xs font-bold text-inverted sm:text-sm"
              :class="{ 'ring-2 ring-warning ring-offset-2 ring-offset-default': inLine.has(i) }"
            >
              ⭐ VRIJ
            </div>
            <button
              v-else
              type="button"
              class="flex aspect-square items-center justify-center rounded-lg border p-1 text-center text-[0.65rem] leading-tight break-words transition sm:text-sm"
              :class="[
                card.marked.includes(i)
                  ? 'border-primary bg-primary/20 font-semibold line-through decoration-2 decoration-primary'
                  : 'border-default bg-elevated/40 hover:bg-elevated',
                { 'ring-2 ring-warning ring-offset-2 ring-offset-default': inLine.has(i) }
              ]"
              :aria-pressed="card.marked.includes(i)"
              @click="bingo.toggle(topic.id, i)"
            >
              {{ term }}
            </button>
          </template>
        </div>

        <p class="text-xs text-dimmed">
          Klik een vakje aan als het gezegd wordt. Staat de microfoon aan, dan kruist hij zelf aan wat hij hoort, op
          alle kaarten die je al hebt geopend. De woorden pas je aan bij Instellingen → Teksten.
        </p>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-between gap-2">
        <UButton color="neutral" variant="ghost" icon="i-lucide-shuffle" @click="newCard"> Nieuwe kaart </UButton>
        <UButton color="neutral" variant="subtle" @click="open = false"> Sluiten </UButton>
      </div>
    </template>
  </UModal>
</template>
