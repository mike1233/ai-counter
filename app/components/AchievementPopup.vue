<script setup lang="ts">
// "Trofee ontgrendeld": schuift onderin in beeld, één tegelijk uit de wachtrij
const { queue } = useAchievements()

const current = ref<AchievementDef | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

function showNext() {
  if (current.value || !queue.value.length) return
  const [first, ...rest] = queue.value
  queue.value = rest
  current.value = first!
  timer = setTimeout(dismiss, 4500)
}

function dismiss() {
  clearTimeout(timer)
  current.value = null
}

watch(() => queue.value.length, showNext)
// Na het wegschuiven van de vorige: even wachten, dan de volgende
function afterLeave() {
  setTimeout(showNext, 250)
}

onUnmounted(() => clearTimeout(timer))

const tier = computed(() => (current.value ? tiers[current.value.tier] : null))
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-3">
    <Transition name="trophy" @after-leave="afterLeave">
      <button
        v-if="current && tier"
        type="button"
        class="pointer-events-auto flex max-w-md items-center gap-3 rounded-full border border-white/10 bg-neutral-900/95 py-2 pr-5 pl-2 text-left text-white shadow-2xl backdrop-blur"
        :style="{ boxShadow: `0 0 0 1px ${tier.color}55, 0 12px 40px -8px ${tier.color}88` }"
        aria-live="polite"
        @click="dismiss"
      >
        <span
          class="trophy-icon flex size-12 shrink-0 items-center justify-center rounded-full"
          :style="{ background: `radial-gradient(circle at 30% 30%, ${tier.color}, ${tier.color}66)` }"
        >
          <UIcon :name="tier.icon" class="size-6 text-neutral-900" />
        </span>
        <span class="min-w-0">
          <span class="block text-[11px] font-semibold tracking-wider uppercase" :style="{ color: tier.color }">
            Trofee ontgrendeld · {{ tier.label }}
          </span>
          <span class="block truncate font-bold">{{ current.name }}</span>
          <span class="block truncate text-xs text-white/70">{{ current.description }}</span>
        </span>
        <span class="ml-1 shrink-0 text-sm font-bold" :style="{ color: tier.color }">+{{ tier.points }}</span>
      </button>
    </Transition>
  </div>
</template>

<style scoped>
.trophy-enter-active {
  transition:
    transform 0.45s cubic-bezier(0.2, 1.4, 0.4, 1),
    opacity 0.3s;
}
.trophy-leave-active {
  transition:
    transform 0.3s ease-in,
    opacity 0.3s;
}
.trophy-enter-from,
.trophy-leave-to {
  transform: translateY(120%) scale(0.9);
  opacity: 0;
}
.trophy-enter-active .trophy-icon {
  animation: trophy-pop 0.7s 0.2s ease-out;
}
@keyframes trophy-pop {
  0% {
    transform: scale(0.6) rotate(-20deg);
  }
  60% {
    transform: scale(1.2) rotate(8deg);
  }
  100% {
    transform: scale(1) rotate(0);
  }
}
</style>
