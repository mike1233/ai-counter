<script setup lang="ts">
import { renderSVG } from 'uqr'

const open = defineModel<boolean>('open', { default: false })

const { counts, topics, countOf } = useCounter()
const { settings, replaceAll } = useSettings()
const trophies = useAchievements()
const toast = useToast()

// --- Versturen ---
const includeSettings = ref(false)
// De standen vastleggen op het moment dat je het venster opent
const snapshot = ref<Record<string, number>>({})
const code = ref('')
const link = ref('')

watch(open, isOpen => {
  if (isOpen) snapshot.value = { ...counts.value }
})

const snapshotSummary = computed(() => topics.value.map(t => `${t.name} ${snapshot.value[t.id] ?? 0}`).join(' · '))

// Code opnieuw maken als het venster opent of het vinkje verandert (async door compressie)
watch(
  [open, includeSettings],
  async () => {
    if (!open.value) return
    const c = await encodeTransfer(
      snapshot.value,
      includeSettings.value ? toRaw(settings.value) : undefined,
      trophies.unlocked.value
    )
    code.value = c
    link.value = transferLinkFor(c)
  },
  { immediate: true }
)

// Een QR-code kan maar een beperkte hoeveelheid tekst bevatten
const qr = computed(() => {
  if (!link.value) return { svg: '', tooLong: false }
  try {
    return { svg: renderSVG(link.value, { border: 2 }), tooLong: false }
  } catch {
    return { svg: '', tooLong: true }
  }
})

const canShare = import.meta.client && typeof navigator.share === 'function'

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    trophies.flag('transfer')
    toast.add({ title: `${what} gekopieerd`, icon: 'i-lucide-clipboard-check', color: 'success', duration: 1500 })
  } catch {
    toast.add({ title: 'Kopiëren lukte niet, selecteer de tekst handmatig', color: 'error' })
  }
}

async function share() {
  try {
    trophies.flag('transfer')
    await navigator.share({ title: 'AI-teller', text: `AI-teller: ${snapshotSummary.value}`, url: link.value })
  } catch {
    // Gebruiker heeft het deelvenster gesloten
  }
}

// --- Ontvangen ---
const pasted = ref('')
const pending = ref<TransferPayload | null>(null)
const applyCount = ref(true)
const applySettings = ref(true)

async function receive(input: string) {
  const payload = await decodeTransfer(input)
  if (!payload) {
    toast.add({ title: 'Dat is geen geldige AI-teller-code', icon: 'i-lucide-circle-x', color: 'error' })
    return
  }
  applyCount.value = true
  applySettings.value = true
  pending.value = payload
  pasted.value = ''
  open.value = false
}

function acceptPending() {
  const p = pending.value
  if (!p) return
  const done: string[] = []
  if (applyCount.value) {
    counts.value = { ...p.counts }
    if (p.achievements) trophies.merge(p.achievements as Record<string, number>)
    done.push('standen')
  }
  if (p.settings !== undefined && applySettings.value) {
    replaceAll(p.settings)
    done.push('instellingen')
  }
  if (done.length) {
    trophies.flag('transfer')
    toast.add({ title: `Overgenomen: ${done.join(' en ')}`, icon: 'i-lucide-check', color: 'success' })
  }
  pending.value = null
}

// Vergelijking per onderwerp: eigen onderwerpen, plus onderwerpen die alleen in de code zitten
const compareRows = computed(() => {
  const p = pending.value
  if (!p) return []
  const incomingSettings = p.settings !== undefined ? sanitizeSettings(p.settings) : null
  const incoming = incomingSettings
    ? incomingSettings.topics.map(t => resolveTopic(t, incomingSettings.customCurses))
    : []
  const nameOf = (id: string) =>
    topics.value.find(t => t.id === id)?.name ?? incoming.find(t => t.id === id)?.name ?? id
  const ids = [...new Set([...topics.value.map(t => t.id), ...Object.keys(p.counts)])]
  return ids
    .map(id => ({ id, name: nameOf(id), local: countOf(id), received: p.counts[id] ?? 0 }))
    .filter(r => r.local || r.received || topics.value.some(t => t.id === r.id))
})

const pendingAge = computed(() => {
  if (!pending.value?.createdAt) return null
  const minutes = Math.round((Date.now() - pending.value.createdAt) / 60_000)
  if (minutes < 1) return 'zojuist'
  if (minutes < 60) return `${minutes} min geleden`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours} uur geleden`
  return `${Math.round(hours / 24)} dagen geleden`
})

// Geopend via een link of QR-code? Dan staat de stand in de hash.
onMounted(() => {
  if (location.hash.startsWith('#sync=')) {
    const hash = location.hash
    // Hash meteen weghalen, zodat een refresh of bladwijzer de stand niet opnieuw importeert
    history.replaceState(null, '', location.pathname + location.search)
    receive(hash)
  }
})
</script>

<template>
  <UModal
    v-model:open="open"
    title="Voortgang overzetten"
    description="Neem je stand mee naar een ander device, of deel je instellingen. Er wordt niets online opgeslagen."
  >
    <template #body>
      <div class="space-y-6">
        <section class="space-y-3">
          <h3 class="font-semibold">Versturen</h3>
          <p class="text-sm text-muted">
            {{ snapshotSummary }}
          </p>

          <UCheckbox
            v-model="includeSettings"
            label="Ook instellingen meenemen"
            description="Vloeken, teksten, microfoonwoorden, uiterlijk. De code wordt dan langer."
          />

          <div
            v-if="qr.svg"
            class="mx-auto w-52 rounded-lg bg-white p-1 [&>svg]:h-auto [&>svg]:w-full"
            v-html="qr.svg"
          />
          <UAlert
            v-else-if="qr.tooLong"
            color="warning"
            variant="subtle"
            icon="i-lucide-qr-code"
            title="Te veel voor een QR-code"
            description="Gebruik de link of de code hieronder."
          />
          <p v-if="qr.svg" class="text-center text-xs text-muted">Scan met de camera van je telefoon</p>

          <div class="flex flex-wrap gap-2">
            <UButton icon="i-lucide-link" variant="soft" :disabled="!link" @click="copy(link, 'Link')">
              Kopieer link
            </UButton>
            <UButton
              icon="i-lucide-clipboard"
              variant="soft"
              color="neutral"
              :disabled="!code"
              @click="copy(code, 'Code')"
            >
              Kopieer code
            </UButton>
            <UButton
              v-if="canShare"
              icon="i-lucide-share-2"
              variant="soft"
              color="neutral"
              :disabled="!link"
              @click="share"
            >
              Delen
            </UButton>
          </div>
        </section>

        <USeparator />

        <section class="space-y-3">
          <h3 class="font-semibold">Ontvangen</h3>
          <form class="flex gap-2" @submit.prevent="receive(pasted)">
            <UInput v-model="pasted" placeholder="Plak een code of link" class="flex-1" autocomplete="off" />
            <UButton type="submit" icon="i-lucide-download" :disabled="!pasted.trim()"> Laden </UButton>
          </form>
        </section>
      </div>
    </template>
  </UModal>

  <!-- Bevestigen voordat we iets overschrijven -->
  <UModal
    :open="!!pending"
    title="Voortgang ontvangen"
    @update:open="
      (v: boolean) => {
        if (!v) pending = null
      }
    "
  >
    <template #body>
      <div v-if="pending" class="space-y-4">
        <table class="w-full text-sm">
          <thead>
            <tr class="text-xs text-muted">
              <th class="py-1 text-left font-normal">Onderwerp</th>
              <th class="py-1 text-right font-normal">Dit device</th>
              <th class="py-1 text-right font-normal">Ontvangen</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-for="row in compareRows" :key="row.id">
              <td class="py-1.5">
                {{ row.name }}
              </td>
              <td class="py-1.5 text-right tabular-nums">
                {{ row.local }}
              </td>
              <td
                class="py-1.5 text-right font-bold tabular-nums"
                :class="row.received < row.local ? 'text-warning' : 'text-primary'"
              >
                {{ row.received }}
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="pendingAge" class="text-center text-xs text-muted">Code gemaakt {{ pendingAge }}</p>

        <div class="space-y-2">
          <UCheckbox
            v-model="applyCount"
            label="Standen overnemen"
            description="Behaalde trofeeën worden samengevoegd."
          />
          <UCheckbox
            v-if="pending.settings !== undefined"
            v-model="applySettings"
            label="Instellingen overnemen"
            description="Vervangt al je huidige instellingen, ook de onderwerpen."
          />
        </div>

        <UAlert
          v-if="applyCount && compareRows.some(r => r.received < r.local)"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          title="Een of meer ontvangen standen zijn lager dan die op dit device."
        />
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" @click="pending = null"> Annuleren </UButton>
        <UButton
          icon="i-lucide-check"
          :disabled="!applyCount && !(pending?.settings !== undefined && applySettings)"
          @click="acceptPending"
        >
          Overnemen
        </UButton>
      </div>
    </template>
  </UModal>
</template>
