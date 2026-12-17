<script setup lang="ts">
// Confetti over het hele scherm bij een bingo. Puur CSS, verdwijnt vanzelf.
const { celebration } = useBingo()

interface Piece {
  id: number
  left: number
  delay: number
  duration: number
  color: string
  size: number
  drift: number
  round: boolean
}

const colors = ['#f5c542', '#ff4d6d', '#4dd2ff', '#7cff6b', '#c77dff', '#ff9f1c']
const pieces = ref<Piece[]>([])
let timer: ReturnType<typeof setTimeout> | undefined
let nextId = 0

watch(celebration, c => {
  if (!c) return
  const amount = c.full ? 220 : 90 + c.lines * 30
  pieces.value = Array.from({ length: amount }, () => ({
    id: nextId++,
    left: Math.random() * 100,
    delay: Math.random() * 0.6,
    duration: 2.2 + Math.random() * 1.8,
    color: colors[Math.floor(Math.random() * colors.length)]!,
    size: 6 + Math.random() * 8,
    drift: (Math.random() - 0.5) * 200,
    round: Math.random() < 0.3
  }))
  clearTimeout(timer)
  timer = setTimeout(() => {
    pieces.value = []
    celebration.value = null
  }, 4800)
})

onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <div v-if="pieces.length" class="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden="true">
    <span
      v-for="p in pieces"
      :key="p.id"
      class="confetti absolute -top-4 block"
      :style="{
        left: `${p.left}%`,
        width: `${p.size}px`,
        height: `${p.round ? p.size : p.size * 0.45}px`,
        background: p.color,
        borderRadius: p.round ? '9999px' : '2px',
        animationDelay: `${p.delay}s`,
        animationDuration: `${p.duration}s`,
        '--drift': `${p.drift}px`
      }"
    />
  </div>
</template>

<style scoped>
.confetti {
  animation-name: confetti-fall;
  animation-timing-function: cubic-bezier(0.3, 0.6, 0.6, 1);
  animation-fill-mode: both;
}

@keyframes confetti-fall {
  from {
    transform: translate3d(0, 0, 0) rotate(0deg);
    opacity: 1;
  }
  85% {
    opacity: 1;
  }
  to {
    transform: translate3d(var(--drift), 105vh, 0) rotate(720deg);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .confetti {
    display: none;
  }
}
</style>
