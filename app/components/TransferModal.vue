<script setup lang="ts">
import { renderSVG } from 'uqr'

const open = defineModel<boolean>('open', { default: false })

const { count } = useCurses()
const toast = useToast()

// --- Versturen ---
// De link en code leggen de stand vast op het moment dat je het venster opent
const snapshot = ref(0)
watch(open, (isOpen) => {
  if (isOpen) snapshot.value = count.value
})

const link = computed(() => (open.value ? transferLink(snapshot.value) : ''))
const code = computed(() => (open.value ? encodeTransfer(snapshot.value) : ''))
const qrSvg = computed(() => (link.value ? renderSVG(link.value, { border: 2 }) : ''))

const canShare = import.meta.client && typeof navigator.share === 'function'

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.add({ title: `${what} gekopieerd`, icon: 'i-lucide-clipboard-check', color: 'success', duration: 1500 })
  } catch {
    toast.add({ title: 'Kopiëren lukte niet, selecteer de tekst handmatig', color: 'error' })
  }
}

async function share() {
  try {
    await navigator.share({ title: 'AI-teller', text: `AI-teller: ${snapshot.value}`, url: link.value })
  } catch {
    // Gebruiker heeft het deelvenster gesloten
  }
}

// --- Ontvangen ---
const pasted = ref('')
const pending = ref<TransferPayload | null>(null)

function receive(input: string) {
  const payload = decodeTransfer(input)
  if (!payload) {
    toast.add({ title: 'Dat is geen geldige AI-teller-code', icon: 'i-lucide-circle-x', color: 'error' })
    return
  }
  pending.value = payload
  pasted.value = ''
  open.value = false
}

function acceptPending() {
  if (!pending.value) return
  count.value = pending.value.count
  toast.add({ title: `Stand overgenomen: ${pending.value.count}`, icon: 'i-lucide-check', color: 'success' })
  pending.value = null
}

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
    description="Neem je stand mee naar een ander device. Er wordt niets online opgeslagen."
  >
    <template #body>
      <div class="space-y-6">
        <section class="space-y-3">
          <h3 class="font-semibold">
            Versturen <span class="text-muted font-normal">(stand: {{ snapshot }})</span>
          </h3>

          <div class="mx-auto w-48 rounded-lg bg-white p-1 [&>svg]:h-auto [&>svg]:w-full" v-html="qrSvg" />
          <p class="text-center text-xs text-muted">
            Scan met de camera van je telefoon
          </p>

          <div class="flex flex-wrap gap-2">
            <UButton icon="i-lucide-link" variant="soft" @click="copy(link, 'Link')">
              Kopieer link
            </UButton>
            <UButton icon="i-lucide-clipboard" variant="soft" color="neutral" @click="copy(code, 'Code')">
              Kopieer code
            </UButton>
            <UButton v-if="canShare" icon="i-lucide-share-2" variant="soft" color="neutral" @click="share">
              Delen
            </UButton>
          </div>
        </section>

        <USeparator />

        <section class="space-y-3">
          <h3 class="font-semibold">
            Ontvangen
          </h3>
          <form class="flex gap-2" @submit.prevent="receive(pasted)">
            <UInput
              v-model="pasted"
              placeholder="Plak een code of link"
              class="flex-1"
              autocomplete="off"
            />
            <UButton type="submit" icon="i-lucide-download" :disabled="!pasted.trim()">
              Laden
            </UButton>
          </form>
        </section>
      </div>
    </template>
  </UModal>

  <!-- Bevestigen voordat we de stand overschrijven -->
  <UModal
    :open="!!pending"
    title="Voortgang ontvangen"
    @update:open="(v: boolean) => { if (!v) pending = null }"
  >
    <template #body>
      <div v-if="pending" class="space-y-3">
        <div class="flex items-center justify-center gap-6 text-center">
          <div>
            <div class="text-xs text-muted">
              Dit device
            </div>
            <div class="text-4xl font-black tabular-nums">
              {{ count }}
            </div>
          </div>
          <UIcon name="i-lucide-arrow-left" class="size-6 text-muted" />
          <div>
            <div class="text-xs text-muted">
              Ontvangen
            </div>
            <div class="text-4xl font-black tabular-nums text-primary">
              {{ pending.count }}
            </div>
          </div>
        </div>
        <p v-if="pendingAge" class="text-center text-xs text-muted">
          Code gemaakt {{ pendingAge }}
        </p>
        <UAlert
          v-if="pending.count < count"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          title="De ontvangen stand is lager dan die op dit device."
        />
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" @click="pending = null">
          Annuleren
        </UButton>
        <UButton icon="i-lucide-check" @click="acceptPending">
          Overnemen
        </UButton>
      </div>
    </template>
  </UModal>
</template>
