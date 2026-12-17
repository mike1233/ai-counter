<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })

const { unlocked, context, points } = useAchievements()

const unlockedCount = computed(() => achievements.filter(a => unlocked.value[a.id]).length)
const percent = computed(() => Math.round((unlockedCount.value / achievements.length) * 100))

const tierOrder: Tier[] = ['platinum', 'gold', 'silver', 'bronze']

// Behaald eerst (nieuwste bovenaan), dan de rest op niveau
const rows = computed(() => {
  const ctx = context.value
  return achievements
    .map((a) => {
      const at = unlocked.value[a.id]
      const hidden = a.secret && !at
      const p = !at && a.progress ? a.progress(ctx) : null
      return {
        def: a,
        tier: tiers[a.tier],
        at,
        hidden,
        progress: p && p.target > 0 ? p : null
      }
    })
    .toSorted((x, y) => {
      if (x.at && y.at) return y.at - x.at
      if (x.at) return -1
      if (y.at) return 1
      if (x.hidden !== y.hidden) return x.hidden ? 1 : -1
      return tierOrder.indexOf(x.def.tier) - tierOrder.indexOf(y.def.tier)
    })
})

const perTier = computed(() =>
  tierOrder.map(t => ({
    tier: tiers[t],
    have: achievements.filter(a => a.tier === t && unlocked.value[a.id]).length,
    of: achievements.filter(a => a.tier === t).length
  }))
)

const fmt = (t: number) =>
  new Date(t).toLocaleString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <UModal v-model:open="open" title="Trofeeënkast" :ui="{ content: 'max-w-xl' }">
    <template #body>
      <div class="space-y-5">
        <!-- Samenvatting -->
        <div class="space-y-3 rounded-lg bg-elevated/60 p-4">
          <div class="flex items-end justify-between">
            <div>
              <div class="text-3xl font-black tabular-nums">
                {{ points }}
                <span class="text-base font-medium text-muted">/ {{ maxPoints }} punten</span>
              </div>
              <div class="text-sm text-muted">
                {{ unlockedCount }} van {{ achievements.length }} trofeeën · {{ percent }}%
              </div>
            </div>
            <div class="flex gap-3">
              <div v-for="t in perTier" :key="t.tier.label" class="text-center" :title="t.tier.label">
                <UIcon :name="t.tier.icon" class="size-5" :style="{ color: t.tier.color }" />
                <div class="text-xs tabular-nums text-muted">
                  {{ t.have }}/{{ t.of }}
                </div>
              </div>
            </div>
          </div>
          <UProgress :model-value="percent" color="warning" />
        </div>

        <!-- Lijst -->
        <ul class="space-y-2">
          <li
            v-for="r in rows"
            :key="r.def.id"
            class="flex items-center gap-3 rounded-lg border border-default p-3"
            :class="{ 'opacity-60': !r.at }"
          >
            <span
              class="flex size-11 shrink-0 items-center justify-center rounded-full"
              :style="r.at
                ? { background: `radial-gradient(circle at 30% 30%, ${r.tier.color}, ${r.tier.color}66)` }
                : { border: `2px dashed ${r.tier.color}88` }"
            >
              <UIcon
                :name="r.hidden ? 'i-lucide-lock' : r.tier.icon"
                class="size-5"
                :class="r.at ? 'text-neutral-900' : ''"
                :style="r.at ? undefined : { color: r.tier.color }"
              />
            </span>

            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="truncate font-semibold">{{ r.hidden ? '???' : r.def.name }}</span>
                <span class="shrink-0 text-xs font-semibold" :style="{ color: r.tier.color }">
                  {{ r.tier.label }} · {{ r.tier.points }}
                </span>
              </div>
              <p class="text-sm text-muted">
                {{ r.hidden ? 'Geheime trofee. Blijf tellen…' : r.def.description }}
              </p>
              <p v-if="r.at" class="text-xs text-dimmed">
                Behaald {{ fmt(r.at) }}
              </p>
              <div v-else-if="r.progress && !r.hidden" class="mt-1.5 flex items-center gap-2">
                <UProgress :model-value="(r.progress.current / r.progress.target) * 100" size="xs" class="flex-1" />
                <span class="text-xs tabular-nums text-muted">{{ r.progress.current }} / {{ r.progress.target }}</span>
              </div>
            </div>
          </li>
        </ul>
      </div>
    </template>
  </UModal>
</template>
